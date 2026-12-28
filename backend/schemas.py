
from pydantic import BaseModel
from typing import Optional

class OrderLookup(BaseModel):
    order_id: str
from pydantic import BaseModel


class OrderLookup(BaseModel):
    order_id: str
    phone_last4: str


class CancelOrderRequest(BaseModel):
    order_id: str
    phone_last4: str
    confirm: bool = False

    phone_last4: str


class HandoffRequest(BaseModel):
    customer_name: str
    order_id: Optional[str] = None
    reason: str
    summary: str

from typing import Optional
from pydantic import BaseModel, Field


class CallCreate(BaseModel):
    customer_name: Optional[str] = None
    phone_number: Optional[str] = None
    order_id: Optional[str] = None

    transcript: list[dict] = Field(default_factory=list)
    tools_used: list[str] = Field(default_factory=list)

    summary: Optional[str] = None
    outcome: str = "Resolved"
    duration_seconds: int = 0