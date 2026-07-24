from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import uuid, json, asyncio

from services.database import get_db
from models.models import Transaction, User, TransactionStatus
from fraud_engine.detector import detector
from kafka.producer import transaction_producer
from core.auth import verify_token

router = APIRouter()

class TransactionCreate(BaseModel):
    user_id:    str
    amount:     float
    merchant:   str
    category:   str
    city:       str
    to_account: str
    status:     str = "completed"

class TransactionOut(BaseModel):
    id:          str
    user_id:     str
    amount:      float
    merchant:    str
    category:    str
    city:        str
    to_account:  str
    status:      str
    risk_score:  int
    risk_level:  str
    is_fraud:    bool
    fraud_flags: list
    timestamp:   datetime

    class Config:
        from_attributes = True

@router.post("/", response_model=TransactionOut)
def create_transaction(
    data: TransactionCreate,
    db: Session = Depends(get_db),
    _: dict = Depends(verify_token),
):
    user = db.query(User).filter(User.id == data.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    result = detector.analyze(data.dict(), {"city": user.city, "avg_spend": user.avg_spend})

    txn = Transaction(
        id=f"TXN{uuid.uuid4().hex[:8].upper()}",
        **data.dict(),
        risk_score=result.risk_score,
        risk_level=result.risk_level,
        is_fraud=result.is_fraud,
        fraud_flags=[{"id": f.rule_id, "desc": f.description} for f in result.flags],
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)

    transaction_producer.send_transaction({**data.dict(), "id": txn.id})
    if result.is_fraud:
        transaction_producer.send_fraud_alert({**data.dict(), "id": txn.id, "risk_score": result.risk_score})

    return txn

@router.get("/", response_model=list[TransactionOut])
def list_transactions(
    skip:      int = Query(0, ge=0),
    limit:     int = Query(50, le=200),
    is_fraud:  Optional[bool] = None,
    user_id:   Optional[str] = None,
    risk_level: Optional[str] = None,
    db: Session = Depends(get_db),
    _: dict = Depends(verify_token),
):
    q = db.query(Transaction)
    if is_fraud is not None: q = q.filter(Transaction.is_fraud == is_fraud)
    if user_id:              q = q.filter(Transaction.user_id == user_id)
    if risk_level:           q = q.filter(Transaction.risk_level == risk_level)
    return q.order_by(Transaction.timestamp.desc()).offset(skip).limit(limit).all()

@router.get("/stream")
async def stream_transactions(db: Session = Depends(get_db)):
    """Server-Sent Events endpoint for the React frontend live feed."""
    async def event_generator():
        last_id = None
        while True:
            q = db.query(Transaction).order_by(Transaction.timestamp.desc()).limit(5)
            for txn in q.all():
                if txn.id != last_id:
                    last_id = txn.id
                    payload = {
                        "id": txn.id, "amount": txn.amount, "merchant": txn.merchant,
                        "risk_score": txn.risk_score, "is_fraud": txn.is_fraud,
                        "timestamp": txn.timestamp.isoformat(),
                    }
                    yield f"data: {json.dumps(payload)}\n\n"
            await asyncio.sleep(2)

    return StreamingResponse(event_generator(), media_type="text/event-stream")

@router.get("/{txn_id}", response_model=TransactionOut)
def get_transaction(txn_id: str, db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    txn = db.query(Transaction).filter(Transaction.id == txn_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return txn
