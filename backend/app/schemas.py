from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field


class TaskType(StrEnum):
    CODING = "coding"
    WRITING = "writing"
    SUMMARIZATION = "summarization"
    TRANSLATION = "translation"
    REASONING = "reasoning"


class RouteRequest(BaseModel):
    query: str = Field(min_length=1, max_length=100_000, description="The user's request")
    max_tokens: int = Field(default=500, ge=1, le=4_000)
    model_override: str | None = Field(default=None, max_length=200)
    comparison: "ComparisonRequest | None" = None


class AnswerToCompare(BaseModel):
    model: str = Field(max_length=200)
    answer: str = Field(min_length=1, max_length=50_000)


class ComparisonRequest(BaseModel):
    first: AnswerToCompare
    second: AnswerToCompare


class RouteResponse(BaseModel):
    response_type: Literal["answer"] = "answer"
    answer: str
    task: TaskType
    provider: str
    model: str
    routing_reason: str
    confidence: float = Field(ge=0, le=1)
    fallback_used: bool


class ComparisonResponse(BaseModel):
    response_type: Literal["comparison"] = "comparison"
    evaluator_model: str
    comparison: str
