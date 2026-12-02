"""TrustChain AI FastAPI application entry point."""

import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.api.router import api_router
from backend.config import get_settings
from backend.security import RedactingLogFilter

settings = get_settings()

# Attach sensitive-data redaction filter to root logger
root_logger = logging.getLogger()
root_logger.setLevel(getattr(logging, settings.log_level.upper(), logging.INFO))
redactor = RedactingLogFilter()
for handler in root_logger.handlers:
    handler.addFilter(redactor)
root_logger.addFilter(redactor)

logger = logging.getLogger("trustchain")


def create_app() -> FastAPI:
    app = FastAPI(
        title="TrustChain AI API",
        description=(
            "Self-Auditing AI Decision Engine (SNH-AI-05). "
            "Gemini-powered evidence extraction paired with deterministic policy evaluation, "
            "conflict detection, verifiable decision traces, and hash-linked audit logs."
        ),
        version=settings.app_version,
        openapi_url="/api/v1/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
    )

    @app.middleware("http")
    async def limit_request_size_and_security_headers(request: Request, call_next):
        content_length = request.headers.get("content-length")
        max_body = settings.max_upload_bytes + (2 * 1024 * 1024)
        if content_length and content_length.isdigit() and int(content_length) > max_body:
            return JSONResponse(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                content={"error": {"code": "REQUEST_TOO_LARGE", "message": "Request payload exceeds size limit"}},
            )
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": f"HTTP_{exc.status_code}",
                    "message": exc.detail if isinstance(exc.detail, str) else "Request failed",
                    "details": exc.detail if not isinstance(exc.detail, str) else None,
                }
            },
            headers=exc.headers,
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server exception: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected internal error occurred.",
                }
            },
        )

    app.include_router(api_router)
    return app


app = create_app()
