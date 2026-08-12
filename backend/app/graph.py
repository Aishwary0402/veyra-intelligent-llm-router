from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app.models import candidates_for
from app.schemas import TaskType


class RouterState(TypedDict, total=False):
    query: str
    task: TaskType
    routing_reason: str
    confidence: float
    candidates: list[str]


KEYWORDS: dict[TaskType, tuple[str, ...]] = {
    TaskType.CODING: ("code", "python", "javascript", "typescript", "bug", "error", "exception", "api", "function", "sql", "algorithm"),
    TaskType.SUMMARIZATION: ("summarize", "summary", "summarise", "tldr", "key points", "brief this"),
    TaskType.TRANSLATION: ("translate", "translation", "in french", "in hindi", "in spanish", "in german", "in japanese"),
    TaskType.WRITING: ("write", "rewrite", "email", "blog", "essay", "cover letter", "post", "tone"),
}


def classify_task(state: RouterState) -> RouterState:
    query = state["query"].lower()
    for task, keywords in KEYWORDS.items():
        matched = next((word for word in keywords if word in query), None)
        if matched:
            return {
                "task": task,
                "routing_reason": f"Classified as {task.value} from the signal: '{matched}'.",
                "confidence": 0.92,
            }
    return {
        "task": TaskType.REASONING,
        "routing_reason": "No specialised keyword matched, so the request was treated as general reasoning.",
        "confidence": 0.70,
    }


def choose_models(state: RouterState) -> RouterState:
    profiles = candidates_for(state["task"])
    return {"candidates": [profile.model for profile in profiles]}


def build_routing_graph():
    graph = StateGraph(RouterState)
    graph.add_node("classify_task", classify_task)
    graph.add_node("choose_models", choose_models)
    graph.add_edge(START, "classify_task")
    graph.add_edge("classify_task", "choose_models")
    graph.add_edge("choose_models", END)
    return graph.compile()
