from dataclasses import dataclass

from app.schemas import TaskType


@dataclass(frozen=True)
class ModelProfile:
    provider: str
    model: str
    specialties: tuple[TaskType, ...]
    confidence: float


# All requests use OpenRouter's API. The provider field identifies the model lab,
# which lets the router demonstrate multi-provider selection through one gateway.
MODEL_PROFILES = (
    ModelProfile(
        provider="Poolside",
        model="poolside/laguna-s-2.1:free",
        specialties=(TaskType.CODING,),
        confidence=0.93,
    ),
    ModelProfile(
        provider="Cohere",
        model="cohere/north-mini-code:free",
        specialties=(TaskType.CODING,),
        confidence=0.85,
    ),
    ModelProfile(
        provider="Google",
        model="google/gemma-4-26b-a4b-it:free",
        specialties=(TaskType.WRITING, TaskType.TRANSLATION),
        confidence=0.88,
    ),
    ModelProfile(
        provider="NVIDIA",
        model="nvidia/nemotron-3-ultra-550b-a55b:free",
        specialties=(TaskType.SUMMARIZATION,),
        confidence=0.91,
    ),
    ModelProfile(
        provider="NVIDIA",
        model="nvidia/nemotron-3-super-120b-a12b:free",
        specialties=(TaskType.REASONING, TaskType.WRITING, TaskType.TRANSLATION),
        confidence=0.89,
    ),
    ModelProfile(
        provider="Qwen",
        model="qwen/qwen3-next-80b-a3b-instruct:free",
        specialties=(TaskType.REASONING, TaskType.WRITING, TaskType.TRANSLATION),
        confidence=0.86,
    ),
    ModelProfile(
        provider="Qwen",
        model="qwen/qwen3-coder-480b-a35b-instruct:free",
        specialties=(TaskType.CODING,),
        confidence=0.90,
    ),
    # Final safety net: OpenRouter selects an available free model when a
    # specialised free endpoint is temporarily unavailable.
    ModelProfile(
        provider="OpenRouter",
        model="openrouter/free",
        specialties=(
            TaskType.CODING,
            TaskType.WRITING,
            TaskType.SUMMARIZATION,
            TaskType.TRANSLATION,
            TaskType.REASONING,
        ),
        confidence=0.60,
    ),
)


def candidates_for(task: TaskType) -> list[ModelProfile]:
    """Return preferred models first, followed by sensible cross-provider fallbacks."""
    preferred = [profile for profile in MODEL_PROFILES if task in profile.specialties]
    fallbacks = [profile for profile in MODEL_PROFILES if profile not in preferred]
    return preferred + fallbacks
