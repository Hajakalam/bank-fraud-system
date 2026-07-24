"""
Run standalone:  python -m kafka.consumer
Runs as a background service consuming the transactions topic.
"""
import json
import logging
from kafka import KafkaConsumer
from kafka.errors import KafkaError
from core.config import settings
from fraud_engine.detector import detector
from services.database import SessionLocal
from models.models import Transaction, User

logger = logging.getLogger(__name__)

def run_consumer():
    try:
        consumer = KafkaConsumer(
            settings.KAFKA_TOPIC_TRANSACTIONS,
            bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
            group_id="fraud-detection-group",
            auto_offset_reset="latest",
            value_deserializer=lambda m: json.loads(m.decode("utf-8")),
            enable_auto_commit=True,
        )
        logger.info("Kafka consumer started, listening for transactions…")

        for message in consumer:
            txn_data = message.value
            db = SessionLocal()
            try:
                user = db.query(User).filter(User.id == txn_data.get("user_id")).first()
                if not user:
                    continue

                result = detector.analyze(txn_data, {
                    "city": user.city,
                    "avg_spend": user.avg_spend,
                })

                txn = db.query(Transaction).filter(Transaction.id == txn_data["id"]).first()
                if txn:
                    txn.risk_score  = result.risk_score
                    txn.risk_level  = result.risk_level
                    txn.is_fraud    = result.is_fraud
                    txn.fraud_flags = [{"id": f.rule_id, "desc": f.description} for f in result.flags]
                    db.commit()
                    logger.info(f"Processed {txn_data['id']}: risk={result.risk_score} fraud={result.is_fraud}")
            except Exception as e:
                logger.error(f"Error processing message: {e}")
                db.rollback()
            finally:
                db.close()

    except KafkaError as e:
        logger.error(f"Kafka consumer error: {e}")

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run_consumer()
