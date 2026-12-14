from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    DATABASE_URL: str = "mysql+pymysql://root:@localhost:3306/farm_to_home"
    DB_SSL_CA: str = ""
    SECRET_KEY: str = "farm-to-home-demo-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    DEMO_AUTH_MODE: bool = True  # Local college demo mode ONLY; set False in production
    FRONTEND_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ALLOWED_ORIGINS: str = ""

    # Mandi Price Intelligence (MandiBhavAajKa) - Credentials read from backend .env only
    MANDI_PROVIDER: str = "mandibhavaajka"
    MANDI_API_KEY: str = ""
    MANDI_API_BASE_URL: str = "https://mandibhavaajka.com/api/v1"

    # Platform Defaults
    MIN_ORDER_AMOUNT: float = 0.0
    DEFAULT_DELIVERY_CHARGE: float = 30.0
    FREE_DELIVERY_THRESHOLD: float = 500.0

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origins(self) -> List[str]:
        raw = self.CORS_ALLOWED_ORIGINS.strip() or self.FRONTEND_ORIGINS
        return [origin.strip() for origin in raw.split(",") if origin.strip()]


settings = Settings()
