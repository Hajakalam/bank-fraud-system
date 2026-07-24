import json
import logging
from kafka import KafkaProducer
from kafka.errors import KafkaError
from core.config import settings

logger = logging.getLogger(__name__)

class TransactionProducer:
    def __init__(self):
        self._producer = None

    def _get_producer(self) -> KafkaProducer:
        if self._producer is None:
            self._producer = KafkaProducer(
                bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
                value_serializer=lambda v: json.dumps(v, default=str).encode("utf-8"),
                key_serializer=lambda k: k.encode("utf-8") if k else None,
                acks="all",
                retries=3,
            )
        return self._producer

    def send_transaction(self, transaction: dict):
        try:
            producer = self._get_producer()
            future = producer.send(
                settings.KAFKA_TOPIC_TRANSACTIONS,
                key=transaction.get("user_id"),
                value=transaction,
            )
            future.get(timeout=10)
            logger.info(f"Transaction {transaction['id']} sent to Kafka")
        except KafkaError as e:
            logger.warning(f"Kafka unavailable, skipping stream: {e}")

    def send_fraud_alert(self, transaction: dict):
        try:
            producer = self._get_producer()
            producer.send(
                settings.KAFKA_TOPIC_FRAUD_ALERTS,
                key=transaction.get("user_id"),
                value={"alert": "FRAUD_DETECTED", "transaction": transaction},
            )
            logger.info(f"Fraud alert sent for transaction {transaction['id']}")
        except KafkaError as e:
            logger.warning(f"Kafka unavailable for fraud alert: {e}")

    def close(self):
        if self._producer:
            self._producer.flush()
            self._producer.close()

transaction_producer = TransactionProducer()
