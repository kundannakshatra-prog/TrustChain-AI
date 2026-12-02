"""Environment-based application configuration."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_env: Literal["development", "test", "production"] = "development"
    app_name: str = "TrustChain AI"
    app_version: str = "0.1.0"
    log_level: str = "INFO"
    debug: bool = False

    database_url: str = Field(
        default="postgresql+psycopg://trustchain:change_me_local_dev_password@localhost:5432/trustchain_ai"
    )

    jwt_secret_key: str = Field(
        default="dev-only-insecure-secret-change-in-production-32chars"
    )
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 480
    cookie_secure: bool = False
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    storage_backend: Literal["local"] = "local"
    local_storage_path: str = "./storage_data"
    max_upload_size_mb: int = 10

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: int = 30
    gemini_max_retries: int = 2
    ai_provider_mode: Literal["auto", "gemini", "deterministic"] = "auto"

    rate_limit_auth_per_minute: int = 20
    rate_limit_api_per_minute: int = 120

    @field_validator("max_upload_size_mb")
    @classmethod
    def validate_max_upload(cls, v: int) -> int:
        if v < 1 or v > 50:
            raise ValueError("MAX_UPLOAD_SIZE_MB must be between 1 and 50")
        return v

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def storage_dir(self) -> Path:
        path = Path(self.local_storage_path).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
