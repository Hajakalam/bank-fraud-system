from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import List, Dict
from core.config import settings

@dataclass
class FraudFlag:
    rule_id:     str
    description: str
    weight:      int

@dataclass
class FraudResult:
    is_fraud:   bool
    risk_score: int
    risk_level: str
    flags:      List[FraudFlag] = field(default_factory=list)

RULES = {
    "R001": FraudFlag("R001", "Transaction > ₹1,00,000",            30),
    "R002": FraudFlag("R002", "5+ transactions within 1 minute",     35),
    "R003": FraudFlag("R003", "Different city within 5 minutes",     40),
    "R004": FraudFlag("R004", "Night-time transaction (2–4 AM)",     20),
    "R005": FraudFlag("R005", "Sudden 5× spending spike",            25),
    "R006": FraudFlag("R006", "Multiple failed attempts",            30),
    "R007": FraudFlag("R007", "Flagged recipient account",           45),
}

SUSPICIOUS_ACCOUNTS = {"ACC-9947", "ACC-3821", "ACC-7734"}

# In-memory window for rapid transaction detection (use Redis in production)
_user_txn_times: Dict[str, List[datetime]] = {}

class FraudDetector:
    def analyze(self, txn: dict, user: dict) -> FraudResult:
        flags: List[FraudFlag] = []
        score = 0

        # R001: Large amount
        if txn["amount"] > settings.FRAUD_AMOUNT_THRESHOLD:
            flags.append(RULES["R001"]); score += RULES["R001"].weight

        # R002: Rapid multiple transactions
        uid = txn["user_id"]
        now = datetime.utcnow()
        window = now - timedelta(seconds=settings.FRAUD_RAPID_WINDOW_SECS)
        _user_txn_times.setdefault(uid, [])
        _user_txn_times[uid] = [t for t in _user_txn_times[uid] if t > window]
        if len(_user_txn_times[uid]) >= settings.FRAUD_RAPID_COUNT:
            flags.append(RULES["R002"]); score += RULES["R002"].weight
        _user_txn_times[uid].append(now)

        # R003: Geo anomaly
        if txn.get("city") and user.get("city") and txn["city"] != user["city"]:
            flags.append(RULES["R003"]); score += RULES["R003"].weight

        # R004: Night transaction
        hour = now.hour
        if 2 <= hour <= 4:
            flags.append(RULES["R004"]); score += RULES["R004"].weight

        # R005: Spending spike
        avg = user.get("avg_spend", 1) or 1
        if txn["amount"] > avg * settings.FRAUD_SPENDING_SPIKE_X:
            flags.append(RULES["R005"]); score += RULES["R005"].weight

        # R006: Failed status
        if txn.get("status") == "failed":
            flags.append(RULES["R006"]); score += RULES["R006"].weight

        # R007: Suspicious recipient
        if txn.get("to_account") in SUSPICIOUS_ACCOUNTS:
            flags.append(RULES["R007"]); score += RULES["R007"].weight

        score = min(100, score)
        risk_level = "high" if score >= 70 else "medium" if score >= 40 else "low"
        is_fraud = len(flags) > 0 and score >= 30

        return FraudResult(is_fraud=is_fraud, risk_score=score,
                           risk_level=risk_level, flags=flags)

detector = FraudDetector()
