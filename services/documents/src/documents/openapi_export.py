import sys

from documents.application import create_app
from documents.settings import Settings
from petportal_service.app import openapi_document as render_openapi
from petportal_service.app import write_openapi


def openapi_document() -> str:
    app = create_app(Settings.model_validate({"jwt_secret": "openapi-export-only", "log_level": "WARNING"}))
    return render_openapi(app, indent=2, sort_keys=True)


def main() -> None:
    write_openapi(openapi_document(), sys.argv)


if __name__ == "__main__":
    main()
