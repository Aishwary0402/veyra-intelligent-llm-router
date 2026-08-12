from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.providers.openrouter import OpenRouterClient, OpenRouterError
from app.schemas import ComparisonResponse, RouteRequest, RouteResponse
from app.service import RoutingService

app = FastAPI(title="Intelligent API Router", version="1.0.0")
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()],
    allow_credentials=False,
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)


def get_routing_service() -> RoutingService:
    return RoutingService(OpenRouterClient(settings))


@app.post("/v1/route", response_model=RouteResponse | ComparisonResponse, status_code=status.HTTP_200_OK)
async def route_query(request: RouteRequest) -> RouteResponse | ComparisonResponse:
    """Accept one query, classify its task, select a model, and return its answer."""
    try:
        return await get_routing_service().route(request)
    except OpenRouterError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from error
