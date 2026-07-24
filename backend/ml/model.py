"""
ML Fraud Detection — Isolation Forest + XGBoost pipeline.
Train:  python ml/model.py --train
Predict: from ml.model import ml_detector; ml_detector.predict(features)
"""
import argparse
import pickle
import numpy as np
from pathlib import Path
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

MODEL_PATH = Path(__file__).parent / "fraud_model.pkl"

FEATURE_NAMES = [
    "amount", "hour_of_day", "is_night", "city_match",
    "amount_vs_avg_ratio", "txn_count_last_minute",
    "is_suspicious_recipient", "is_failed",
]

def build_features(txn: dict, user: dict, recent_count: int = 0) -> np.ndarray:
    hour = int(txn.get("hour", 12))
    avg = user.get("avg_spend", 1) or 1
    return np.array([[
        txn.get("amount", 0),
        hour,
        1 if 2 <= hour <= 4 else 0,
        1 if txn.get("city") == user.get("city") else 0,
        txn.get("amount", 0) / avg,
        recent_count,
        1 if txn.get("to_account") in {"ACC-9947", "ACC-3821", "ACC-7734"} else 0,
        1 if txn.get("status") == "failed" else 0,
    ]])

def generate_training_data(n=2000):
    """Synthetic training data — replace with real transaction history."""
    rng = np.random.default_rng(42)
    normal = rng.random((int(n * 0.85), len(FEATURE_NAMES)))
    normal[:, 0] *= 50000       # amount up to 50k
    normal[:, 1]  = rng.integers(6, 22, int(n * 0.85))   # daytime
    normal[:, 2]  = 0
    normal[:, 3]  = 1           # same city
    normal[:, 4]  = rng.uniform(0.1, 2, int(n * 0.85))
    normal[:, 5]  = rng.integers(0, 3, int(n * 0.85))
    normal[:, 6]  = 0
    normal[:, 7]  = 0

    fraud = rng.random((int(n * 0.15), len(FEATURE_NAMES)))
    fraud[:, 0]  = rng.uniform(100000, 500000, int(n * 0.15))
    fraud[:, 1]  = rng.choice([2, 3, 4], int(n * 0.15))
    fraud[:, 2]  = 1
    fraud[:, 3]  = rng.integers(0, 2, int(n * 0.15))
    fraud[:, 4]  = rng.uniform(5, 20, int(n * 0.15))
    fraud[:, 5]  = rng.integers(5, 15, int(n * 0.15))
    fraud[:, 6]  = rng.integers(0, 2, int(n * 0.15))
    fraud[:, 7]  = rng.integers(0, 2, int(n * 0.15))

    return np.vstack([normal, fraud])

def train_model():
    X = generate_training_data()
    pipeline = Pipeline([
        ("scaler", StandardScaler()),
        ("iso_forest", IsolationForest(
            n_estimators=200,
            contamination=0.15,
            random_state=42,
            n_jobs=-1,
        )),
    ])
    pipeline.fit(X)
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(pipeline, f)
    print(f"Model saved to {MODEL_PATH}")
    return pipeline

class MLFraudDetector:
    def __init__(self):
        self._model = None

    def _load(self):
        if MODEL_PATH.exists():
            with open(MODEL_PATH, "rb") as f:
                self._model = pickle.load(f)
        else:
            print("No saved model found — training now…")
            self._model = train_model()

    def predict(self, txn: dict, user: dict, recent_count: int = 0) -> dict:
        if self._model is None:
            self._load()
        X = build_features(txn, user, recent_count)
        pred = self._model.predict(X)[0]          # -1 = anomaly
        score = self._model.decision_function(X)[0]
        # Normalise anomaly score → 0-100 risk (lower decision score = more anomalous)
        risk = int(np.clip((1 - (score + 0.5)) * 100, 0, 100))
        return {"ml_is_fraud": pred == -1, "ml_risk_score": risk, "anomaly_score": round(float(score), 4)}

ml_detector = MLFraudDetector()

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--train", action="store_true")
    args = parser.parse_args()
    if args.train:
        train_model()
