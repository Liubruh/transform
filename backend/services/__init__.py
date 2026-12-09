"""
短码生成与冲突重试
流式写盘
过期校验
定时清理任务
"""
import asyncio
import mimetypes
import secrets
import string
import uuid
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

import aiofiles
from config import CHUNK_SIZE, CLEANUP_INTERVAL_SECONDS, MAX_FILE_SIZE, UPLOAD_DIR
from fastapi import HTTPException, UploadFile
from models import ShareItem, ShareType
from tortoise.exceptions import IntegrityError

alphabet = string.ascii_letters + string.digits  # A-Z, a-z, 0-9
def generate_short_code(length: int = 6) -> str:
    return "".join(secrets.choice(alphabet) for _ in range(length))

def calc_expires_at(expire_hours: int | None) -> datetime | None:
    if not expire_hours:
        return None
    return datetime.now() + timedelta(hours=expire_hours)

async def create_text_share(content: str, expire_hours: int | None) -> ShareItem:
    expires_at = calc_expires_at(expire_hours=expire_hours)
    for _ in range(5): # 最多重试5次
        try:
            return await ShareItem.create(
                code=generate_short_code(),
                item_type=ShareType.TEXT,
                text_content=content,
                expires_at=expires_at,
            )
        except IntegrityError:
            continue
    raise HTTPException(status_code=500, detail="Failed to create share item")

async def create_file_share(file: UploadFile, expire_hours: int | None) -> ShareItem:
    original_name = Path(file.filename).name if file.filename else "unnamed"
    ext = Path(original_name).suffix[:16] # 限制后缀长度
    stored_name = f"{uuid.uuid4().hex}{ext}" # .hex 表示将UUID转换成32位十六进制字符串
    save_path = UPLOAD_DIR / stored_name

    total_size = 0
    try:
        async with aiofiles.open(save_path, "wb") as out_file:
            while chunk := await file.read(CHUNK_SIZE): # 海象运算符，在读取的同时把结果赋给chunk
                total_size  += len(chunk)
                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File size exceeds {MAX_FILE_SIZE / 1024 / 1024}MB",
                    )
                await out_file.write(chunk)
    except Exception:
        save_path.unlink(missing_ok=True) # 如果文件不存在，也不会抛出异常
        raise
    mime_type = (
        file.content_type
        or mimetypes.guess_type(original_name)[0] # 返回(type, encoding)
        or "application/octet-stream"
    )
    expires_at = calc_expires_at(expire_hours=expire_hours)

    for _ in range(5):
        try:
            return await ShareItem.create(
                code=generate_short_code(),
                item_type = ShareType.FILES,
                original_filename = original_name,
                stored_filename = stored_name,
                mime_type = mime_type,
                expires_at = expires_at,
            )
        except IntegrityError:
            continue

    save_path.unlink(missing_ok=True)
    raise HTTPException(status_code=500, detail="Failed to create share item")

async def get_valid_share(code: str) -> ShareItem:
    """
    Return ShareItem if valid, else raise HTTPException.
    """
    item = await ShareItem.get_or_none(code=code)
    if item is None:
        raise HTTPException(status_code=404, detail="Share item not found")
    if item.expired_at and datetime.now(UTC) > item.expired_at:
        raise HTTPException(status_code=404, detail="Share item expired")
    return item

async def clean_expired_loop() -> None:
    """后台定时清理过期记录及对应磁盘文件"""
    while True:
        try:
            now = datetime.now(UTC)
            expired_items = await ShareItem.filter(expired_at__lt=now)
            for item in expired_items:
                if item.item_type == ShareType.FILES and item.stored_filename:
                    (UPLOAD_DIR / item.stored_filename).unlink(missing_ok=True)
                    # unlink表示删除对应目录下的文件
                await item.delete()
        except asyncio.CancelledError:  # 任务被取消时触发
            break
        except Exception as e:
            print(f"[cleanup Error]: {e}")
        await asyncio.sleep(CLEANUP_INTERVAL_SECONDS)
