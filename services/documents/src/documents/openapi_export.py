import json
import sys
from pathlib import Path

from documents.application import create_app
from documents.settings import Settings


def openapi_document() -> str:
    app = create_app(Settings.model_validate({"jwt_secret": "openapi-export-only", "log_level": "WARNING"}))
    return json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n"


def main() -> None:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("openapi.json")
    target.write_text(openapi_document(), encoding="utf-8")


if __name__ == "__main__":
    main()
