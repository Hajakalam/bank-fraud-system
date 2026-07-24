from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://fraud_user:fraud_pass@db:5432/fraud_db"
    SECRET_KEY:   str = "change-me-in-production-use-secrets-manager"
    ALGORITHM:    str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    KAFKA_BOOTSTRAP_SERVERS: str = "kafka:9092"
    KAFKA_TOPIC_TRANSACTIONS: str = "banking.transactions"
    KAFKA_TOPIC_FRAUD_ALERTS: str = "banking.fraud_alerts"

    REDIS_URL: str = "redis://redis:6379"

    FRAUD_AMOUNT_THRESHOLD: float   = 100000.0
    FRAUD_RAPID_COUNT:       int    = 5
    FRAUD_RAPID_WINDOW_SECS: int    = 60
    FRAUD_SPENDING_SPIKE_X:  float  = 5.0

    class Config:
        env_file = ".env"

settings = Settings()
