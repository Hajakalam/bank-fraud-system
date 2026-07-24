from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from services.database import get_db
from models.models import Transaction
from core.auth import verify_token, require_admin

router = APIRouter()

@router.get("/summary")
def fraud_summary(db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    total  = db.query(Transaction).count()
    frauds = db.query(Transaction).filter(Transaction.is_fraud == True).count()
    fraud_amount = db.query(func.sum(Transaction.amount)).filter(Transaction.is_fraud == True).scalar() or 0
    total_amount = db.query(func.sum(Transaction.amount)).scalar() or 0
    return {
        "total_transactions": total,
        "fraud_count":        frauds,
        "fraud_rate":         round(frauds / total * 100, 2) if total else 0,
        "fraud_amount":       fraud_amount,
        "total_amount":       total_amount,
    }

@router.get("/alerts")
def fraud_alerts(
    risk_level: str = None,
    db: Session = Depends(get_db),
    _: dict = Depends(verify_token),
):
    q = db.query(Transaction).filter(Transaction.is_fraud == True)
    if risk_level:
        q = q.filter(Transaction.risk_level == risk_level)
    return q.order_by(Transaction.timestamp.desc()).limit(100).all()

@router.post("/{txn_id}/review")
def mark_reviewed(txn_id: str, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    txn = db.query(Transaction).filter(Transaction.id == txn_id).first()
    if txn:
        txn.is_fraud = False
        db.commit()
    return {"status": "reviewed", "txn_id": txn_id, "reviewed_by": admin.get("sub")}
