from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "Cutout AI - Unlimited Background Remover"
    API_V1_STR: str = "/api"
    
    # CORS Origins
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]
    
    # Max file size: 15MB
    MAX_FILE_SIZE: int = 15 * 1024 * 1024

    class Config:
        case_sensitive = True

settings = Settings()
