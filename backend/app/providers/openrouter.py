import httpx

from app.config import Settings


class OpenRouterError(Exception):
    """A request to OpenRouter could not be completed."""


class OpenRouterClient:
    def __init__(self, settings: Settings):
        self._settings = settings

    async def complete(self, *, model: str, query: str, max_tokens: int, system_prompt: str | None = None) -> str:
        payload = {
            "model": model,
            "messages": ([{"role": "system", "content": system_prompt}] if system_prompt else []) + [{"role": "user", "content": query}],
            "max_tokens": max_tokens,
        }
        headers = {
            "Authorization": f"Bearer {self._settings.openrouter_api_key}",
            "Content-Type": "application/json",
            "X-Title": self._settings.app_name,
        }
        try:
            async with httpx.AsyncClient(timeout=self._settings.request_timeout_seconds) as client:
                response = await client.post(
                    f"{self._settings.openrouter_base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            if not content:
                raise OpenRouterError("The model returned an empty response.")
            return content
        except (httpx.HTTPError, KeyError, IndexError, TypeError) as error:
            raise OpenRouterError(str(error)) from error
