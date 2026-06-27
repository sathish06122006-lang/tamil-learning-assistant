"""
LLM Service — uses Ollama for local Tamil responses.
"""
import httpx
from loguru import logger
from core.config import settings

class LLMService:
    def __init__(self):
        self.base_url = settings.OLLAMA_BASE_URL
        self.model = settings.OLLAMA_MODEL
        self.timeout = httpx.Timeout(120.0)
        logger.info(f"✅ Ollama initialized with {self.model}")

    async def generate(self, system_prompt: str, user_message: str) -> str:
        """Generate response using Ollama."""
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt + "\nAlways respond in Tamil language ONLY."},
                {"role": "user", "content": user_message},
            ],
            "stream": False,
            "options": {
                "temperature": 0.7,
                "top_p": 0.9,
                "num_predict": 512,
            },
        }
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/api/chat",
                    json=payload,
                )
                resp.raise_for_status()
                data = resp.json()
                return data["message"]["content"]
            except Exception as e:
                logger.error(f"Ollama error: {e}")
                raise RuntimeError(f"AI error: {str(e)}")

    async def generate_structured(self, prompt: str, output_schema: str) -> str:
        """Generate structured JSON output."""
        system = f"Output ONLY valid JSON.\nSchema: {output_schema}"
        return await self.generate(system, prompt)

    async def is_available(self) -> bool:
        """Check if Ollama is available."""
        async with httpx.AsyncClient(timeout=httpx.Timeout(5.0)) as client:
            try:
                resp = await client.get(f"{self.base_url}/api/tags")
                return resp.status_code == 200
            except:
                return False

    async def list_models(self) -> list[str]:
        return ["phi3:latest"]