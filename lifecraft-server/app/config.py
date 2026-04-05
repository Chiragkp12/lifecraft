"""Application configuration."""
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """App settings loaded from environment variables."""
    supabase_url: str = "https://your-project.supabase.co"
    supabase_key: str = "your-anon-key"
    jwt_secret: str = "lifecraft-dev-secret-change-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440  # 24 hours
    max_battle_players: int = 100
    tick_rate: float = 0.05  # 20 ticks per second
    world_size: float = 1000.0

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
