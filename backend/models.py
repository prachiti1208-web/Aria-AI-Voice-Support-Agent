from sqlalchemy import DateTime
from datetime import datetime

from sqlalchemy import Column, Integer, String, Float
from database import Base

from sqlalchemy import JSON, DateTime
from datetime import datetime

class Call(Base):
    __tablename__ = "calls"

    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String, nullable=True)
    phone_number = Column(String, nullable=True)
    order_id = Column(String, nullable=True)

    transcript = Column(JSON, default=list)
    tools_used = Column(JSON, default=list)

    summary = Column(String, nullable=True)
    outcome = Column(String, default="In Progress")

    started_at = Column(DateTime, default=datetime.utcnow)
    ended_at = Column(DateTime, nullable=True)
    duration_seconds = Column(Integer, default=0)

class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(String, unique=True, index=True)
    customer_name = Column(String)
    phone_last4 = Column(String)
    product = Column(String)
    amount = Column(Float)
    payment_method = Column(String)
    status = Column(String)
    courier = Column(String, nullable=True)
    tracking_id = Column(String, nullable=True)
    expected_delivery = Column(String, nullable=True)

class Handoff(Base):
    __tablename__ = "handoffs"

    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String)
    order_id = Column(String, nullable=True)
    reason = Column(String)
    summary = Column(String)
    status = Column(String, default="Pending")
    created_at = Column(DateTime, default=datetime.utcnow)