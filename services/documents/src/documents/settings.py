from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="", extra="ignore", case_sensitive=False)

    database_url: str = "postgresql+psycopg://pet_portal:pet_portal@db:5432/documents"
    kafka_bootstrap_servers: str = "kafka:9092"
    kafka_enabled: bool = True
    kafka_group_id: str = "documents"
    jwt_secret: SecretStr
    api_base_url: str = "http://api:3000"
    billing_base_url: str = "http://billing:8080"
    upstream_timeout_seconds: float = Field(default=15.0, gt=0)
    database_connect_timeout_seconds: int = Field(default=10, ge=1)
    log_level: str = "INFO"
