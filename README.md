# Veyra — Intelligent Multi-LLM Router

Veyra is a full-stack application that accepts a user query through one API endpoint and routes it to the most appropriate free LLM available through OpenRouter. It supports automatic routing, user-selected models, model fallback, answer comparison, and chat sessions.

The project is built for development and evaluation without paid model credits. OpenRouter provides one API format for accessing models from multiple AI providers.

## Why Veyra?

Different models have different strengths. A coding model may be better for debugging, while a long-context model may be better for summarisation. Veyra makes that choice transparent:

- It identifies the query type.
- It selects a specialised model from an ordered list.
- It falls back to another model when a free endpoint is unavailable.
- It shows the selected provider, model, routing reason, and task-to-model match score.
- Users can override automatic routing and compare two responses to the same question.

> The task-to-model match score estimates whether the selected model is suitable for the detected task. It is not a claim that the generated answer is guaranteed correct. The answer-comparison feature evaluates the actual responses instead.

## Features

- Single FastAPI endpoint: `POST /v1/route`
- Python backend using FastAPI and LangGraph
- Automatic routing for coding, writing, summarisation, translation, and general reasoning
- Multiple model providers through OpenRouter
- Ordered fallbacks for free-model availability failures
- Manual model override from the frontend sidebar
- Multi-chat interface with separate chat sessions
- Second-opinion workflow: obtain another model's answer for the same question
- Neutral answer comparison using an evaluator model
- Environment-based configuration and no API keys in source code
- Responsive React + TypeScript frontend

## Architecture

```mermaid
flowchart LR
    U[User] --> F[React frontend]
    F -->|POST /v1/route| A[FastAPI backend]
    A --> G[LangGraph routing flow]
    G --> C[Task classifier]
    C --> P[Model-selection policy]
    P --> O[OpenRouter API]
    O --> M1[Poolside]
    O --> M2[Cohere]
    O --> M3[Google]
    O --> M4[NVIDIA]
    O --> M5[Qwen]
    O --> FR[OpenRouter free fallback]
    O --> A
    A --> F
```

### Backend flow

```mermaid
flowchart TD
    R[Receive user query] --> T[Classify task in LangGraph]
    T --> S[Create ordered candidate list]
    S --> Q{Manual model selected?}
    Q -->|Yes| M[Call selected model]
    Q -->|No| F[Call preferred model]
    F --> OK{Successful response?}
    OK -->|Yes| OUT[Return answer and routing metadata]
    OK -->|No| NEXT[Try next fallback]
    NEXT --> F
    M --> OUT
```

## Technology stack

| Layer | Technology | Purpose |
|---|---|---|
| Backend | Python, FastAPI | HTTP API and request validation |
| Routing workflow | LangGraph | Explicit, inspectable routing graph |
| LLM gateway | OpenRouter | One API for multiple model providers |
| HTTP client | HTTPX | Asynchronous calls to OpenRouter |
| Frontend | React, TypeScript, Vite | Responsive chat interface |
| UI utilities | Lucide React, React Markdown | Icons and formatted model responses |
| Tests | Pytest | Routing-logic tests |

## Supported providers and model policy

All model calls go through OpenRouter. The providers below refer to the model creators, satisfying the multi-provider routing requirement while keeping one consistent API integration.

| Provider | Model | Primary use |
|---|---|---|
| Poolside | `poolside/laguna-s-2.1:free` | Coding and debugging |
| Cohere | `cohere/north-mini-code:free` | Coding fallback |
| Qwen | `qwen/qwen3-coder-480b-a35b-instruct:free` | Complex code generation |
| Google | `google/gemma-4-26b-a4b-it:free` | Writing and translation |
| NVIDIA | `nvidia/nemotron-3-ultra-550b-a55b:free` | Long-context summarisation |
| NVIDIA | `nvidia/nemotron-3-super-120b-a12b:free` | General reasoning |
| Qwen | `qwen/qwen3-next-80b-a3b-instruct:free` | General assistant fallback |
| OpenRouter | `openrouter/free` | Final free-model availability fallback |

Free model availability can change. Veyra therefore tries candidates in order and uses `openrouter/free` as its final automatic fallback.

## Routing strategy

The current router intentionally uses transparent, rule-based task classification. This is predictable, inexpensive, fast, and easy to explain during evaluation.

| Detected task | Example signals | Routing intent |
|---|---|---|
| Coding | `python`, `code`, `bug`, `error`, `SQL`, `function` | Choose a coding-specialised model |
| Summarisation | `summarise`, `summary`, `TL;DR`, `key points` | Prefer long-context summarisation |
| Translation | `translate`, `in Hindi`, `in French` | Prefer multilingual instruction following |
| Writing | `email`, `blog`, `rewrite`, `cover letter` | Prefer writing-capable instruction models |
| General reasoning | No specialised signal | Prefer a general reasoning model |

The LangGraph workflow has two explicit nodes:

1. `classify_task` — identifies the task and produces a classifier-confidence value.
2. `choose_models` — produces an ordered list of preferred models and fallbacks.

This separation makes the policy easy to test and replace later with an LLM-based classifier or an embeddings classifier if required.

## Project structure

```text
APIrouter/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI application and endpoint
│   │   ├── config.py            # Environment configuration
│   │   ├── schemas.py           # Request/response models
│   │   ├── graph.py             # LangGraph classifier and routing graph
│   │   ├── models.py            # Extensible model-provider registry
│   │   ├── service.py           # Routing, fallback, and comparison service
│   │   └── providers/
│   │       └── openrouter.py    # OpenRouter API adapter
│   ├── tests/
│   │   └── test_graph.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # Chat workspace and state
│   │   ├── types.ts             # Frontend API types
│   │   └── styles.css           # Responsive UI styles
│   ├── package.json
│   └── .env.example
└── README.md
```

## Prerequisites

- Python 3.11 or newer
- Node.js 20 or newer
- An OpenRouter account and API key

### Get an OpenRouter API key

1. Create or sign in to an account at [OpenRouter](https://openrouter.ai/).
2. Open the [API Keys page](https://openrouter.ai/keys).
3. Create and copy an API key.
4. Use free models with the `:free` suffix for development and evaluation.

Do not commit your API key to GitHub.

## Local setup

### 1. Configure the backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and add your OpenRouter key:

```env
OPENROUTER_API_KEY=your_openrouter_key
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
REQUEST_TIMEOUT_SECONDS=60
CORS_ORIGINS=http://localhost:5173
```

Create a virtual environment and install dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Start the API:

```bash
.venv/bin/python -m uvicorn app.main:app --reload
```

The API starts at `http://127.0.0.1:8000`.

### 2. Configure and run the frontend

Open a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## API reference

Veyra exposes one endpoint:

```text
POST /v1/route
```

### Automatic routing request

```json
{
  "query": "Explain why this Python function returns None.",
  "max_tokens": 500
}
```

### Manual model selection request

```json
{
  "query": "Create a Python calculator.",
  "model_override": "poolside/laguna-s-2.1:free",
  "max_tokens": 500
}
```

### Example response

```json
{
  "response_type": "answer",
  "answer": "...",
  "task": "coding",
  "provider": "Poolside",
  "model": "poolside/laguna-s-2.1:free",
  "routing_reason": "Classified as coding from the signal: 'python'.",
  "confidence": 0.92,
  "fallback_used": false
}
```

### Compare two answers

The frontend uses the same endpoint to evaluate two answers to the same question:

```json
{
  "query": "What is the value of pi?",
  "comparison": {
    "first": {
      "model": "model-a",
      "answer": "First answer"
    },
    "second": {
      "model": "model-b",
      "answer": "Second answer"
    }
  }
}
```

## Testing

Run backend tests from the `backend` directory:

```bash
PYTHONDONTWRITEBYTECODE=1 .venv/bin/python -m pytest -q -p no:cacheprovider
```

Build the production frontend from the `frontend` directory:

```bash
npm run build
```

## Adding a new provider or model

The model registry is intentionally centralised in `backend/app/models.py`.

To add a model available on OpenRouter:

1. Add a `ModelProfile` entry with its provider name, OpenRouter model ID, supported task types, and task-model match estimate.
2. Add the same model to the frontend `MODELS` list if it should be manually selectable.
3. Add a routing test in `backend/tests/test_graph.py` if it changes selection priority.

Example:

```python
ModelProfile(
    provider="Example AI",
    model="example-ai/example-model:free",
    specialties=(TaskType.WRITING, TaskType.REASONING),
    confidence=0.85,
)
```

No changes are required to the FastAPI endpoint contract or the OpenRouter adapter.

## Deployment

### Backend

Deploy the FastAPI service to a Python-compatible host such as Render, Railway, Fly.io, or a cloud VM. Configure these environment variables in the hosting platform:

```env
OPENROUTER_API_KEY=your_openrouter_key
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
REQUEST_TIMEOUT_SECONDS=60
CORS_ORIGINS=https://your-frontend-domain.example
```

Use this start command:

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

### Frontend

Deploy the Vite app to Vercel, Netlify, or Cloudflare Pages. Set:

```env
VITE_API_BASE_URL=https://your-backend-domain.example
```

Then run:

```bash
npm run build
```

Deploy the generated `frontend/dist` directory.

## Trade-offs and limitations

- **Free models are not production-SLA models.** They can be rate-limited, slower during busy periods, or removed. The fallback mechanism mitigates this but cannot guarantee capacity.
- **Rule-based classification is intentionally simple.** It is transparent and suitable for an assignment demo, but production systems could combine rules, embeddings, model classification, historical quality data, cost, and latency measurements.
- **Task-model match is not answer accuracy.** A model that is a strong fit for a task can still produce a weaker answer than another model in a particular instance.
- **Chat sessions are browser-memory sessions.** They are not stored in a database and reset when the page is refreshed. A production version could add authenticated persistence.
- **Comparison is an LLM evaluation.** It is useful for explanation and UX, but it is not an objective ground-truth benchmark.

## Future improvements

- Add response streaming with Server-Sent Events for faster perceived latency.
- Add latency, failure-rate, and token-cost metrics per model.
- Add a semantic/LLM classifier for ambiguous requests.
- Add health checks and temporary circuit breaking for unavailable models.
- Persist chats per user using a database and authentication.
- Add structured output modes and tool calling.
- Add an automated evaluation dataset to benchmark routing decisions and response quality.

## Security notes

- `.env` is ignored by Git and must never be committed.
- The frontend does not receive the OpenRouter API key; only the backend uses it.
- Set `CORS_ORIGINS` to your deployed frontend domain before production deployment.
- Do not send confidential information to free third-party model endpoints.

## License

This project is created for assignment and educational use.
