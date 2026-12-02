import pytest

from petportal_service.testing.telemetry import InMemoryTelemetry, in_memory_telemetry


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    for item in items:
        if "/integration/" in str(item.path):
            item.add_marker(pytest.mark.integration)


@pytest.fixture
def otel() -> InMemoryTelemetry:
    telemetry = in_memory_telemetry("petportal-service-tests")
    telemetry.clear()
    return telemetry
