from app.graph import build_routing_graph
from app.models import MODEL_PROFILES
from app.providers.openrouter import OpenRouterClient, OpenRouterError
from app.schemas import ComparisonResponse, RouteRequest, RouteResponse


class RoutingService:
    def __init__(self, client: OpenRouterClient):
        self._client = client
        self._graph = build_routing_graph()
        self._profiles = {profile.model: profile for profile in MODEL_PROFILES}

    async def route(self, request: RouteRequest) -> RouteResponse | ComparisonResponse:
        if request.comparison:
            return await self._compare_answers(request)

        decision = self._graph.invoke({"query": request.query})
        candidate_models = [request.model_override] if request.model_override else decision["candidates"]
        errors: list[str] = []

        for index, model in enumerate(candidate_models):
            try:
                answer = await self._client.complete(
                    model=model,
                    query=request.query,
                    max_tokens=request.max_tokens,
                    system_prompt=(
                        "Give a helpful, accurate answer directly. Match the user's requested depth. "
                        "For simple factual questions, lead with the direct answer and keep it concise. "
                        "Use Markdown only when it improves readability. Do not expose chain-of-thought."
                    ),
                )
                profile = self._profiles.get(model)
                return RouteResponse(
                    answer=answer,
                    task=decision["task"],
                    provider=profile.provider if profile else "OpenRouter custom model",
                    model=model,
                    routing_reason=("Selected manually by the user." if request.model_override else decision["routing_reason"]),
                    confidence=(profile.confidence if profile else 0.70) if request.model_override else min(decision["confidence"], profile.confidence if profile else 0.70),
                    fallback_used=index > 0,
                )
            except OpenRouterError as error:
                errors.append(f"{model}: {error}")

        raise OpenRouterError(
            "No free model is available right now. Please try again in a moment. "
            "Free OpenRouter capacity can be temporarily rate-limited."
        )

    async def _compare_answers(self, request: RouteRequest) -> ComparisonResponse:
        comparison = request.comparison
        assert comparison is not None
        evaluator = "nvidia/nemotron-3-super-120b-a12b:free"
        prompt = f"""You are a neutral response evaluator. Compare two answers to the user's question.
Question: {request.query}

Answer A ({comparison.first.model}):
{comparison.first.answer}

Answer B ({comparison.second.model}):
{comparison.second.answer}

State which answer is better for this specific question and why. Assess correctness, relevance, clarity, and completeness. Be concise (maximum 130 words), honest if they are equally good, and do not invent facts."""
        result = await self._client.complete(model=evaluator, query=prompt, max_tokens=350)
        return ComparisonResponse(evaluator_model=evaluator, comparison=result)
