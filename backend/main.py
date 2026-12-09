"""
文本上传
文件流式上传
元数据查询
在线预览/强制下载
"""
import asyncio
from contextlib import asynccontextmanager

import uvicorn
from config import TORTOISE_ORM
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.share import router as share_router
from services import clean_expired_loop
from tortoise import Tortoise


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时：初始化数据库并建表
    # Tortoise 1.x 的上下文基于 contextvars，lifespan 与请求处理运行在不同任务中，
    # 必须开启全局回退，请求协程才能拿到数据库连接
    await Tortoise.init(config=TORTOISE_ORM, _enable_global_fallback=True)
    await Tortoise.generate_schemas()

    # 启动后台过期清理协程
    cleanup_task = asyncio.create_task(clean_expired_loop())
    try:
        yield  # 启动应用
    finally:
        # 关闭时：取消清理任务并关闭数据库
        cleanup_task.cancel()
        await Tortoise.close_connections()

app = FastAPI(title="QuickShare API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(share_router)

if __name__ == '__main__':
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
