from typing import Final

from petportal_service.auth import service_token

SERVICE_SUBJECT: Final = "00000000-0000-4000-8000-00000000a002"


def documents_service_token(secret: str, now: int) -> str:
    return service_token(secret, now, SERVICE_SUBJECT)
