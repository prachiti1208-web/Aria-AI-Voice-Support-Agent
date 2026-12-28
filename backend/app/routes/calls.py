from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime

from database import get_db
from models import Call
from schemas import CallCreate

router = APIRouter(prefix="/calls", tags=["Call History"])


# Save a completed call
@router.post("/")
def save_call(
    request: CallCreate,
    db: Session = Depends(get_db)
):
    new_call = Call(
        customer_name=request.customer_name,
        phone_number=request.phone_number,
        order_id=request.order_id,
        transcript=request.transcript,
        tools_used=request.tools_used,
        summary=request.summary,
        outcome=request.outcome,
        duration_seconds=request.duration_seconds,
        ended_at=datetime.utcnow()
    )

    db.add(new_call)
    db.commit()
    db.refresh(new_call)

    return {
        "success": True,
        "message": "Call record saved successfully.",
        "call_id": new_call.id,
        "customer_name": new_call.customer_name,
        "outcome": new_call.outcome
    }


# Retrieve all call records
@router.get("/")
def get_call_history(db: Session = Depends(get_db)):
    calls = db.query(Call).order_by(
        Call.id.desc()
    ).all()

    return {
        "success": True,
        "total_calls": len(calls),
        "calls": calls
    }


# Retrieve one specific call
@router.get("/{call_id}")
def get_call_details(
    call_id: int,
    db: Session = Depends(get_db)
):
    call = db.query(Call).filter(
        Call.id == call_id
    ).first()

    if not call:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=404,
            detail="Call record not found."
        )

    return call