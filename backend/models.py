from enum import Enum

from tortoise import fields, models


class ShareType(str, Enum):
    TEXT = "text"
    FILES = "files"


    # secrets.choice()安全地从字符池 alphabet 中取出字符 重复length次

class ShareItem(models.Model):
    id = fields.IntField(pk=True)
    code = fields.CharField(max_length=16, unique=True, index=True)
    item_type = fields.CharEnumField(ShareType, max_length=10) # "text" or "files"

    # text
    text_content = fields.TextField(null=True)

    # files
    original_filename = fields.CharField(max_length=255, null=True)
    stored_filename = fields.CharField(max_length=512, null=True)
    mime_type = fields.CharField(max_length=128, null=True) # e.g. "text/plain", "application/pdf"
    file_size = fields.BigIntField(null=True)

    # common
    created_at = fields.DateTimeField(auto_now_add=True)
    expired_at = fields.DateTimeField(null=True, index=True)

    class Meta:
        table = "share_items"
