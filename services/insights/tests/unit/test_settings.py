import pytest

from insights.settings import Settings


def test_settings_read_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "s3cret")
    monkeypatch.setenv("AI_TIMEOUT_SECONDS", "12.5")
    monkeypatch.setenv("KAFKA_BOOTSTRAP_SERVERS", "broker:9092")
    settings = Settings()
    assert settings.jwt_secret.get_secret_value() == "s3cret"
    assert settings.ai_timeout_seconds == 12.5
    assert settings.kafka_bootstrap_servers == "broker:9092"
    assert settings.ai_base_url == "http://llm:8080/v1"
    assert settings.ai_chat_model == "chat"
    assert settings.ai_reasoning_effort == "low"
    assert settings.database_url.endswith("/insights")
