import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True) # 创建上传目录

env_path = Path(__file__).resolve().parents[1] / ".env"
# Path(__file__) 获取当前文件路径
# resolve() 转换成绝对路径
# parents[1] 上一级目录
# / ".env" 拼接 .env 文件路径
load_dotenv(env_path)

database_url = os.getenv("DATABASE_URL")

# 文件限制
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB
CHUNK_SIZE = 1024 * 1024
CLEANUP_INTERVAL_SECONDS = 3600  # 1小时

SAFE_INLINE_MIMES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "text/plain",
}

if not database_url:
    raise RuntimeError("DATABASE_URL not set")

TORTOISE_ORM = {
    "connections":{
        "default": database_url
    },
    "apps": {
        "models":{
            "models": ["models"],
            "default_connection": "default"
        }
    },
    "use_tz": True, # 使用时区
    "timezone": "UTC"
}
