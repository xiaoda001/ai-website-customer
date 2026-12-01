from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    database_url: str
    qdrant_url: str
    qdrant_api_key: SecretStr = SecretStr("")
    containerized: bool = False
    qdrant_collection: str = "yunji_knowledge_semantic_v1"
    # Embedding and reranking can use providers independent from the chat LLM.
    embedding_model: str = "Qwen/Qwen3-Embedding-0.6B"
    embedding_base_url: str = ""
    embedding_api_key: str = ""
    embedding_proxy_url: str = ""
    embedding_dimensions: int = 1024
    rerank_model: str = "Qwen/Qwen3-Reranker-0.6B"
    rerank_base_url: str = ""
    rerank_api_key: str = ""
    retrieval_candidate_limit: int = 30
    retrieval_result_limit: int = 6
    embedding_batch_size: int = 32
    evaluation_cases_per_document: int = 3
    evaluation_max_cases: int = 100
    session_cookie_name: str = "yunji_session"
    session_days: int = 7
    session_cookie_secure: bool = False
    chat_session_cookie_name: str = "yunji_chat_session"
    chat_memory_days: int = 7
    chat_recent_message_count: int = 8
    chat_summary_trigger_messages: int = 8
    chat_summary_max_chars: int = 1200
    upload_dir: Path = PROJECT_ROOT / "data" / "uploads"
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    bootstrap_admin_username: str = "admin"
    bootstrap_admin_password: str = ""
    allowed_origins: str = "http://127.0.0.1:3000,http://localhost:3000"

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def embedding_service_credentials(self) -> tuple[str, str]:
        """Use dedicated embedding credentials, falling back for old .env files."""
        if self.embedding_base_url or self.embedding_api_key:
            return self.embedding_base_url, self.embedding_api_key
        return self.llm_base_url, self.llm_api_key

    def service_url(self, value: str) -> str:
        """Make host-local dependencies reachable from the app container."""
        if not self.containerized:
            return value
        parsed = urlsplit(value)
        if parsed.hostname not in {"127.0.0.1", "localhost"}:
            return value
        userinfo = f"{parsed.netloc.rsplit('@', 1)[0]}@" if "@" in parsed.netloc else ""
        host_port = "host.docker.internal"
        if parsed.port:
            host_port += f":{parsed.port}"
        return urlunsplit(parsed._replace(netloc=f"{userinfo}{host_port}"))

    @property
    def effective_database_url(self) -> str:
        return self.service_url(self.database_url)

    @property
    def effective_qdrant_url(self) -> str:
        return self.service_url(self.qdrant_url)

    @property
    def rerank_service_credentials(self) -> tuple[str, str]:
        """Use dedicated reranker credentials, falling back for old .env files."""
        if self.rerank_base_url or self.rerank_api_key:
            return self.rerank_base_url, self.rerank_api_key
        return self.llm_base_url, self.llm_api_key


settings = Settings()
