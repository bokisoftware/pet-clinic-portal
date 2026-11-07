import logging
from http import HTTPStatus
from typing import Final

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from starlette.exceptions import HTTPException as StarletteHTTPException

from petportal_service.json_schema import plain_schema

logger = logging.getLogger(__name__)

PROBLEM_JSON: Final = "application/problem+json"

STATUS_CODES: Final = {
    400: "VALIDATION_ERROR",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    411: "LENGTH_REQUIRED",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "UNPROCESSABLE",
    502: "UPSTREAM_ERROR",
    503: "SERVICE_UNAVAILABLE",
}


class FieldError(BaseModel):
    model_config = ConfigDict(json_schema_extra=plain_schema)

    path: str
    message: str


class ProblemDetails(BaseModel):
    model_config = ConfigDict(json_schema_extra=plain_schema)

    type: str
    title: str
    status: int
    detail: str
    code: str
    errors: list[FieldError] | None = None


class ApiError(Exception):
    def __init__(self, status: int, message: str, code: str | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.code = code or STATUS_CODES.get(status, "ERROR")


def unauthorized(message: str = "Unauthorized") -> ApiError:
    return ApiError(401, message)


def forbidden(message: str = "Forbidden") -> ApiError:
    return ApiError(403, message)


def not_found(message: str = "Not found") -> ApiError:
    return ApiError(404, message)


def bad_request(message: str) -> ApiError:
    return ApiError(400, message)


def status_title(status: int) -> str:
    try:
        return HTTPStatus(status).phrase
    except ValueError:
        return "Error"


def problem(status: int, code: str, detail: str, errors: list[FieldError] | None = None) -> ProblemDetails:
    return ProblemDetails(
        type="about:blank", title=status_title(status), status=status, detail=detail, code=code, errors=errors
    )


def problem_response(
    status: int,
    code: str,
    detail: str,
    errors: list[FieldError] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body = problem(status, code, detail, errors).model_dump(exclude_none=True)
    return JSONResponse(status_code=status, content=body, headers=headers, media_type=PROBLEM_JSON)


async def handle_api_error(_: Request, error: Exception) -> JSONResponse:
    if not isinstance(error, ApiError):
        raise error
    headers = {"WWW-Authenticate": "Bearer"} if error.status == HTTPStatus.UNAUTHORIZED else None
    return problem_response(error.status, error.code, error.message, headers=headers)


async def handle_http_error(_: Request, error: Exception) -> JSONResponse:
    if not isinstance(error, StarletteHTTPException):
        raise error
    code = STATUS_CODES.get(error.status_code, "ERROR")
    return problem_response(error.status_code, code, str(error.detail))


def field_path(location: tuple[object, ...]) -> str:
    return ".".join(str(part) for part in location if part not in ("query", "path", "body"))


async def handle_validation_error(_: Request, error: Exception) -> JSONResponse:
    if not isinstance(error, RequestValidationError):
        raise error
    errors = [
        FieldError(path=field_path(tuple(item["loc"])), message=str(item["msg"])) for item in error.errors()
    ]
    first = errors[0] if errors else FieldError(path="", message="invalid")
    detail = f"{first.path}: {first.message}" if first.path else first.message
    return problem_response(400, "VALIDATION_ERROR", detail, errors or None)


async def handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    logger.exception("unhandled error", extra={"path": request.url.path}, exc_info=error)
    return problem_response(500, "INTERNAL_ERROR", "Internal server error")


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, handle_api_error)
    app.add_exception_handler(StarletteHTTPException, handle_http_error)
    app.add_exception_handler(RequestValidationError, handle_validation_error)
    app.add_exception_handler(Exception, handle_unexpected_error)


def error_responses(*statuses: int) -> dict[int | str, dict[str, object]]:
    return {status: {"model": ProblemDetails, "description": status_title(status)} for status in statuses}
