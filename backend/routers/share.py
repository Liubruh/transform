
from config import SAFE_INLINE_MIMES, UPLOAD_DIR
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from models import ShareType
from schemas import ShareCreateResponse, ShareInfoRequest, TextUploadRequest
from services import create_file_share, create_text_share, get_valid_share

router = APIRouter()

@router.post("/upload/text", response_model=ShareCreateResponse)
async def upload_text(req: TextUploadRequest):
    """上传文本内容并创建分享链接"""
    item = await create_text_share(req.content, req.expire_hours)
    return ShareCreateResponse(code=item.code, expires_at=item.expired_at)

@router.post("/upload/file", response_model=ShareCreateResponse)
async def upload_file(
    file: UploadFile = File(...),
    expire_hours: int | None = Form(default=24, ge=1, le=720),
):
    """上传文件并创建分享链接"""
    item = await create_file_share(file, expire_hours)
    return ShareCreateResponse(code=item.code, expires_at=item.expired_at)

@router.get("/share/{code}", response_model=ShareInfoRequest)
async def get_share_info(code: str):
    """获取分享信息"""
    item = await get_valid_share(code)
    return item

@router.get("/raw/{code}")
async def get_raw_file(code: str, download: bool = Query(default=False)):
    """获取原始文件"""
    item = await get_valid_share(code)
    if item.item_type != ShareType.FILES or not item.stored_filename:
        raise HTTPException(status_code=404, detail="Share item not found or not a file")

    file_path = UPLOAD_DIR / item.stored_filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    # 只有在未强制下载 且 MIME 在安全白名单内时， 才允许浏览器 inline 预览
    can_inline = (not download) and (item.mime_type in SAFE_INLINE_MIMES)
    disposition = 'inline' if can_inline else "attachment" # 浏览器是否允许 inline 预览
    return FileResponse(
        path=file_path,
        media_type=item.mime_type or "application/octet-stream",
        filename=item.original_filename,
        content_disposition_type=disposition, # 浏览器是否预览
    )
