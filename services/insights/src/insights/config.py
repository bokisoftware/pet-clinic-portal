from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="", extra="ignore", case_sensitive=False)

    database_url: str = "postgresql+psycopg://pet_portal:pet_portal@db:5432/insights"
    kafka_brokers: str = "kafka:9092"
    kafka_enabled: bool = True
    kafka_group_id: str = "insights"
    jwt_secret: SecretStr
    ai_base_url: str = "http://llm:8080/v1"
    ai_chat_model: str = "chat"
    ai_reasoning_effort: str = "low"
    ai_timeout_seconds: float = Field(default=60.0, gt=0)
    ai_api_key: SecretStr = SecretStr("local")
    ai_openrouter: bool = False
    retrain_interval_seconds: float = Field(default=3600.0, gt=0)
    untrained_retry_seconds: float = Field(default=120.0, gt=0)
    database_connect_timeout_seconds: int = Field(default=10, ge=1)
    pdf_extract_timeout_seconds: float = Field(default=20.0, gt=0)
    upload_scan_url: str = ""
    upload_scan_timeout_seconds: float = Field(default=30.0, gt=0)
    log_level: str = "INFO"
