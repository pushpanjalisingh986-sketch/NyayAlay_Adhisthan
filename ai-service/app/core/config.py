from typing import Optional

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    internal_service_key: str = Field(min_length=32)
    app_name: str = "NyayAlay AI Service"
    debug: bool = False

    # LLM
    llm_provider: str = "mock"  # mock | openai
    openai_api_key: Optional[str] = None
    openai_model: str = "gpt-4o-mini"
    openai_base_url: Optional[str] = None

    # Optional future providers
    anthropic_api_key: Optional[str] = None
    google_api_key: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )


settings = Settings()