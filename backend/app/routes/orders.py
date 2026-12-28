from schemas import OrderLookup, CancelOrderRequest
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from models import Order, Handoff
from schemas import OrderLookup, HandoffRequest

from database import get_db
from models import Order
from schemas import OrderLookup

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/lookup")
def get_order_details(
    request: OrderLookup,
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(
        Order.order_id == request.order_id.strip().upper()
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found. Please check your order ID."
        )

    if order.phone_last4 != request.phone_last4.strip():
        raise HTTPException(
            status_code=403,
            detail="Phone number verification failed."
        )

    return {
        "order_id": order.order_id,
        "customer_name": order.customer_name,
        "product": order.product,
        "amount": order.amount,
        "payment_method": order.payment_method,
        "status": order.status,
        "courier": order.courier,
        "tracking_id": order.tracking_id,
        "expected_delivery": order.expected_delivery
    }


@router.post("/cancel")
def cancel_order(
    request: CancelOrderRequest,
    db: Session = Depends(get_db)
):
    # Find the order
    order = db.query(Order).filter(
        Order.order_id == request.order_id.strip().upper()
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found."
        )

    # Verify customer's phone number
    if order.phone_last4 != request.phone_last4.strip():
        raise HTTPException(
            status_code=403,
            detail="Phone number verification failed."
        )

    # Require explicit customer confirmation
    if not request.confirm:
        return {
            "success": False,
            "confirmation_required": True,
            "message": "Please confirm if you want to cancel this order."
        }

    # Only Processing orders can be cancelled
    if order.status != "Processing":
        raise HTTPException(
            status_code=409,
            detail=f"This order cannot be cancelled because its status is {order.status}."
        )

    # Update the database
    order.status = "Cancelled"
    db.commit()
    db.refresh(order)

    return {
    "success": True,
    "message": "Your order has been cancelled successfully.",
    "customer_name": order.customer_name,
    "order_id": order.order_id,
    "status": order.status
}

@router.post("/handoff")
def transfer_to_human(
    request: HandoffRequest,
    db: Session = Depends(get_db)
):
    handoff = Handoff(
        customer_name=request.customer_name,
        order_id=request.order_id,
        reason=request.reason,
        summary=request.summary
    )

    db.add(handoff)
    db.commit()
    db.refresh(handoff)

    return {
        "success": True,
        "message": "Customer successfully transferred to human support.",
        "handoff_id": handoff.id,
        "customer_name": handoff.customer_name,
        "order_id": handoff.order_id,
        "reason": handoff.reason,
        "summary": handoff.summary,
        "status": handoff.status
    }