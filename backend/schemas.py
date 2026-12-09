"""
严格区分请求体和响应体，避免将 stored_filename 等内部字段暴露给前端
"""
from datetime import datetime

from models import ShareType
from pydantic import BaseModel, Field


class TextUploadRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=500_000, description="文本内容")
    expire_hours: int | None = Field(default=24, ge=1, le=720, description="过期时间（小时）,None 表示永久")

class ShareCreateResponse(BaseModel):
    code: str
    expires_at: datetime | None = None

class ShareInfoRequest(BaseModel):
    code: str
    item_type: ShareType
    text_content: str | None = None
    original_filename: str | None = None
    mime_type: str | None = None
    file_size: int | None = None
    created_at: datetime
    expires_at: datetime | None = None

    model_config = {
        "from_attributes": True
    }
