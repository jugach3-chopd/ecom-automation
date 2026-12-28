from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "EcomAutomation"
    database_url: str = "sqlite+aiosqlite:///./ecom_auto.db"
    redis_url: str = "redis://localhost:6379/0"

    # Proxy settings
    proxy_provider: str = "brightdata"  # brightdata | oxylabs
    proxy_api_key: str = ""
    proxy_zones: dict[str, str] = {
        "us": "us_residential",
        "jp": "jp_residential",
        "cn": "cn_residential",
        "vn": "vn_residential",
        "de": "de_residential",
    }

    # Crawling
    crawl_request_delay_min: float = 2.0
    crawl_request_delay_max: float = 8.0
    crawl_max_requests_per_ip_per_day: int = 500
    captcha_alert_threshold: float = 0.05

    # API Keys
    anthropic_api_key: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-flash-latest"
    openai_api_key: str = ""
    openai_text_model: str = "gpt-4o-mini"
    # Optional ComfyUI install that draws pictures and video clips on this computer.
    comfyui_dir: str = "C:/AI/ComfyUI"
    comfyui_url: str = "http://127.0.0.1:8188"
    youtube_api_key: str = ""
    hf_api_token: str = ""
    stability_api_key: str = ""
    naver_api_client_id: str = ""
    naver_api_client_secret: str = ""

    # Scheduling
    timezone: str = "Asia/Seoul"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
