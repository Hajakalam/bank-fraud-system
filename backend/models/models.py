from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, JSON, ForeignKey, Enum
from sqlalchemy.orm import relationship
from services.database import Base
from datetime import datetime
import enum

class RiskLevel(str, enum.Enum):
    LOW    = "low"
    MEDIUM = "medium"
    HIGH   = "high"

class TransactionStatus(str, enum.Enum):
    COMPLETED = "completed"
    FAILED    = "failed"
    PENDING   = "pending"

class User(Base):
    __tablename__ = "users"
    id            = Column(String, primary_key=True)
    name          = Column(String, nullable=False)
    email         = Column(String, unique=True, nullable=False)
    phone         = Column(String)
    city          = Column(String)
    avg_spend     = Column(Float, default=0.0)
    balance       = Column(Float, default=0.0)
    is_suspicious = Column(Boolean, default=False)
    created_at    = Column(DateTime, default=datetime.utcnow)
    transactions  = relationship("Transaction", back_populates="user")

class Transaction(Base):
    __tablename__ = "transactions"
    id             = Column(String, primary_key=True)
    user_id        = Column(String, ForeignKey("users.id"))
    amount         = Column(Float, nullable=False)
    merchant       = Column(String)
    category       = Column(String)
    city           = Column(String)
    to_account     = Column(String)
    status         = Column(Enum(TransactionStatus), default=TransactionStatus.COMPLETED)
    risk_score     = Column(Integer, default=0)
    risk_level     = Column(Enum(RiskLevel), default=RiskLevel.LOW)
    is_fraud       = Column(Boolean, default=False)
    fraud_flags    = Column(JSON, default=list)
    ai_explanation = Column(String, nullable=True)
    timestamp      = Column(DateTime, default=datetime.utcnow)
    user           = relationship("User", back_populates="transactions")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id         = Column(Integer, primary_key=True, autoincrement=True)
    action     = Column(String, nullable=False)
    entity     = Column(String)
    entity_id  = Column(String)
    performed_by = Column(String)
    details    = Column(JSON, default=dict)
    timestamp  = Column(DateTime, default=datetime.utcnow)

class FraudRule(Base):
    __tablename__ = "fraud_rules"
    id          = Column(String, primary_key=True)
    description = Column(String)
    weight      = Column(Integer)
    is_active   = Column(Boolean, default=True)
    trigger_count = Column(Integer, default=0)
