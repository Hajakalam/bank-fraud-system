from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from services.database import get_db
from models.models import Transaction
from core.auth import verify_token

router = APIRouter()

@router.get("/hourly")
def hourly_breakdown(db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    rows = (
        db.query(extract("hour", Transaction.timestamp).label("hour"), func.count().label("total"),
                 func.sum(func.cast(Transaction.is_fraud, db.bind.dialect.name == "postgresql" and "int" or "integer")).label("fraud"))
        .group_by("hour").order_by("hour").all()
    )
    return [{"hour": int(r.hour), "total": r.total, "fraud": r.fraud or 0} for r in rows]

@router.get("/categories")
def category_breakdown(db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    rows = (
        db.query(Transaction.category, func.sum(Transaction.amount).label("amount"), func.count().label("count"))
        .group_by(Transaction.category).order_by(func.sum(Transaction.amount).desc()).all()
    )
    return [{"category": r.category, "amount": r.amount, "count": r.count} for r in rows]

@router.get("/risk-distribution")
def risk_distribution(db: Session = Depends(get_db), _: dict = Depends(verify_token)):
    rows = (
        db.query(Transaction.risk_level, func.count().label("count"))
        .group_by(Transaction.risk_level).all()
    )
    return {r.risk_level: r.count for r in rows}
