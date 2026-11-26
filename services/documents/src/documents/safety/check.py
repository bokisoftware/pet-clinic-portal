import asyncio
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from documents.files.sniff import FileKind, sniff
from documents.safety.clamav import ScanUnavailableError, find_malware
from documents.safety.explicit import ExplicitImages
from documents.safety.pdf import has_active_content
from petportal_service.errors import ApiError

MALWARE: Final = "The file was refused: it contains malware"
EXPLICIT: Final = "The image was refused: it looks explicit"
ACTIVE_PDF: Final = "The PDF was refused: it is damaged, protected or contains scripts or attachments"
UNCHECKED: Final = "The file could not be checked right now. Try again in a minute"

logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class SafetySettings:
    clamav_host: str
    clamav_port: int
    timeout_seconds: float
    explicit_model_path: str
    explicit_threshold: float


class UploadSafety:
    def __init__(self, settings: SafetySettings) -> None:
        self.settings = settings
        model = Path(settings.explicit_model_path) if settings.explicit_model_path else None
        self.explicit = ExplicitImages(model) if model is not None and model.is_file() else None

    @property
    def scans_malware(self) -> bool:
        return self.settings.clamav_host != ""

    @property
    def scans_images(self) -> bool:
        return self.explicit is not None

    async def check(self, data: bytes) -> None:
        found = sniff(data)
        kind: FileKind | None = found[0] if found else None
        await self.check_malware(data)
        if kind == "pdf" and await asyncio.to_thread(has_active_content, data):
            raise ApiError(422, ACTIVE_PDF)
        if kind == "image":
            await self.check_image(data)

    async def check_malware(self, data: bytes) -> None:
        if not self.scans_malware:
            return
        settings = self.settings
        try:
            name = await find_malware(
                data, settings.clamav_host, settings.clamav_port, settings.timeout_seconds
            )
        except ScanUnavailableError as error:
            logger.error("malware scan unavailable", extra={"error": str(error)})
            raise ApiError(503, UNCHECKED) from error
        if name is not None:
            logger.warning("upload refused: malware", extra={"signature": name})
            raise ApiError(422, MALWARE)

    async def check_image(self, data: bytes) -> None:
        if self.explicit is None:
            return
        try:
            score = await asyncio.to_thread(self.explicit.score, data)
        except Exception as error:
            logger.error("explicit image check failed", extra={"error": str(error)})
            raise ApiError(503, UNCHECKED) from error
        if score >= self.settings.explicit_threshold:
            logger.warning("upload refused: explicit image", extra={"score": round(score, 3)})
            raise ApiError(422, EXPLICIT)
