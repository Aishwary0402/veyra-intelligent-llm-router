from app.graph import build_routing_graph


def test_code_request_prefers_coding_model():
    result = build_routing_graph().invoke({"query": "Fix this Python API error"})

    assert result["task"] == "coding"
    assert result["candidates"][0] == "poolside/laguna-s-2.1:free"


def test_unknown_request_uses_reasoning():
    result = build_routing_graph().invoke({"query": "What are the trade-offs here?"})

    assert result["task"] == "reasoning"
    assert result["candidates"][0] == "nvidia/nemotron-3-super-120b-a12b:free"
