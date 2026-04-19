from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / ".env"


class Settings(BaseSettings):
    app_name: str = "NPL Portfolio Evaluator API"
    default_language: str = "pt-PT"

    azure_openai_endpoint: str | None = None
    azure_openai_model: str = "gpt-5.4-mini"
    azure_openai_api_version: str = "2025-01-01-preview"

    model_config = SettingsConfigDict(env_file=str(ENV_FILE), env_file_encoding="utf-8", extra="ignore")


settings = Settings()
