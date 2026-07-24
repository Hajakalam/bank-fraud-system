"""
Seed the database with realistic synthetic users and transactions.
Run:  python datasets/seed.py
"""
import sys, os, random, uuid
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from services.database import SessionLocal, engine, Base
from models.models import User, Transaction, FraudRule
from fraud_engine.detector import detector, RULES
from datetime import datetime, timedelta

Base.metadata.create_all(bind=engine)

USERS_DATA = [
    {"name": "Priya Sharma",  "email": "priya@example.com",  "city": "Mumbai",    "avg_spend": 12000, "balance": 245000},
    {"name": "Rahul Verma",   "email": "rahul@example.com",  "city": "Delhi",     "avg_spend": 8500,  "balance": 183000},
    {"name": "Anita Desai",   "email": "anita@example.com",  "city": "Bangalore", "avg_spend": 22000, "balance": 412000},
    {"name": "Karan Mehta",   "email": "karan@example.com",  "city": "Chennai",   "avg_spend": 6200,  "balance": 97000},
    {"name": "Sneha Patel",   "email": "sneha@example.com",  "city": "Hyderabad", "avg_spend": 15000, "balance": 321000},
]

CITIES      = ["Mumbai", "Delhi", "Bangalore", "Chennai", "Kolkata", "Hyderabad"]
MERCHANTS   = ["Swiggy", "Amazon", "Flipkart", "MakeMyTrip", "Apollo", "Tata Power", "BookMyShow", "ATM"]
CATEGORIES  = ["Food & Dining", "Shopping", "Travel", "Healthcare", "Entertainment", "Utilities", "Transfer"]

def seed():
    db = SessionLocal()
    try:
        # Seed fraud rules
        for rule in RULES.values():
            existing = db.query(FraudRule).filter(FraudRule.id == rule.rule_id).first()
            if not existing:
                db.add(FraudRule(id=rule.rule_id, description=rule.description, weight=rule.weight))

        users = []
        for u in USERS_DATA:
            existing = db.query(User).filter(User.email == u["email"]).first()
            if not existing:
                user = User(id=f"U{uuid.uuid4().hex[:6].upper()}", phone="+91-9999999999", **u)
                db.add(user)
                users.append(user)
            else:
                users.append(existing)
        db.commit()

        # Seed 500 transactions over the past 7 days
        for i in range(500):
            user = random.choice(users)
            is_fraud_seed = random.random() < 0.15
            amount = random.uniform(user.avg_spend * 5, user.avg_spend * 10) if is_fraud_seed else random.uniform(200, user.avg_spend * 1.5)
            city   = random.choice(CITIES) if is_fraud_seed else user.city
            days_ago = random.randint(0, 7)
            ts = datetime.utcnow() - timedelta(days=days_ago, hours=random.randint(0, 23), minutes=random.randint(0, 59))

            txn_data = {
                "user_id": user.id, "amount": round(amount, 2),
                "merchant": random.choice(MERCHANTS), "category": random.choice(CATEGORIES),
                "city": city, "to_account": f"ACC-{random.randint(1000, 9999)}",
                "status": "failed" if random.random() < 0.05 else "completed",
            }
            result = detector.analyze(txn_data, {"city": user.city, "avg_spend": user.avg_spend})
            txn = Transaction(
                id=f"TXN{uuid.uuid4().hex[:8].upper()}", timestamp=ts,
                risk_score=result.risk_score, risk_level=result.risk_level,
                is_fraud=result.is_fraud,
                fraud_flags=[{"id": f.rule_id, "desc": f.description} for f in result.flags],
                **txn_data,
            )
            db.add(txn)

        db.commit()
        print(f"Seeded {len(users)} users and 500 transactions.")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
