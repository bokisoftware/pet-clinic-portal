import sys

from fastapi import FastAPI

from insights.application import create_app
from insights.settings import Settings
from petportal_service.app import openapi_document as render_openapi
from petportal_service.app import write_openapi


def export_app() -> FastAPI:
    return create_app(Settings.model_validate({"jwt_secret": "openapi-export-only", "log_level": "WARNING"}))


def openapi_document() -> str:
    return render_openapi(export_app())


def main() -> None:
    write_openapi(openapi_document(), sys.argv)


if __name__ == "__main__":
    main()
