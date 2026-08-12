import { FormEvent, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUp, Bot, CheckCircle2, ChevronDown, Copy, Gauge, GitCompareArrows, LoaderCircle, MessageSquarePlus, Network, PanelLeft, Sparkles, UserRound, X } from "lucide-react";
import type { ComparisonResponse, RouteResponse } from "./types";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

const MODELS = [
  { id: "poolside/laguna-s-2.1:free", name: "Laguna S 2.1", use: "coding & debugging" },
  { id: "cohere/north-mini-code:free", name: "North Mini Code", use: "fast coding help" },
  { id: "qwen/qwen3-coder-480b-a35b-instruct:free", name: "Qwen3 Coder", use: "complex code" },
  { id: "google/gemma-4-26b-a4b-it:free", name: "Gemma 4", use: "writing & translation" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra", use: "long summaries" },
  { id: "nvidia/nemotron-3-super-120b-a12b:free", name: "Nemotron 3 Super", use: "general reasoning" },
  { id: "qwen/qwen3-next-80b-a3b-instruct:free", name: "Qwen3 Next", use: "general assistant" },
  { id: "openrouter/free", name: "OpenRouter Free", use: "available free model" },
];

type Turn = { id: string; question: string; answers: RouteResponse[]; comparison?: ComparisonResponse; loading?: boolean; comparing?: boolean };
type ChatSession = { id: string; title: string; turns: Turn[] };

function newSession(): ChatSession {
  return { id: crypto.randomUUID(), title: "New conversation", turns: [] };
}

function Confidence({ value }: { value: number }) {
  return <span className="confidence"><Gauge size={14} /> {Math.round(value * 100)}% task–model match</span>;
}

function App() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => [newSession()]);
  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [manualModel, setManualModel] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [error, setError] = useState("");
  const activeSession = sessions.find((session) => session.id === activeSessionId) ?? sessions[0];
  const isLoading = activeSession?.turns.some((turn) => turn.loading || turn.comparing) ?? false;
  const manualModelInfo = MODELS.find((model) => model.id === manualModel);

  const updateSession = (updater: (session: ChatSession) => ChatSession) => {
    setSessions((existing) => existing.map((session) => session.id === activeSessionId ? updater(session) : session));
  };

  async function requestAnswer(question: string, modelOverride?: string) {
    const response = await fetch(`${API_BASE_URL}/v1/route`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: question, max_tokens: 500, ...(modelOverride ? { model_override: modelOverride } : {}) }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || "The router could not complete this request.");
    return body as RouteResponse;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = query.trim();
    if (!question || isLoading || !activeSession) return;
    const turnId = crypto.randomUUID();
    const sessionId = activeSession.id;
    const title = activeSession.turns.length === 0 ? question.slice(0, 30) : activeSession.title;
    setQuery(""); setError("");
    setSessions((existing) => existing.map((session) => session.id === sessionId ? { ...session, title, turns: [...session.turns, { id: turnId, question, answers: [], loading: true }] } : session));
    try {
      const answer = await requestAnswer(question, manualModel ?? undefined);
      setSessions((existing) => existing.map((session) => session.id === sessionId ? { ...session, turns: session.turns.map((turn) => turn.id === turnId ? { ...turn, answers: [answer], loading: false } : turn) } : session));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Something went wrong.");
      setSessions((existing) => existing.map((session) => session.id === sessionId ? { ...session, turns: session.turns.map((turn) => turn.id === turnId ? { ...turn, loading: false } : turn) } : session));
    }
  }

  async function askAnotherModel(turn: Turn, model: string) {
    if (turn.loading || isLoading || turn.answers.some((answer) => answer.model === model)) return;
    const sessionId = activeSessionId;
    setError("");
    updateSession((session) => ({ ...session, turns: session.turns.map((item) => item.id === turn.id ? { ...item, loading: true, comparison: undefined } : item) }));
    try {
      const answer = await requestAnswer(turn.question, model);
      setSessions((existing) => existing.map((session) => session.id === sessionId ? { ...session, turns: session.turns.map((item) => item.id === turn.id ? { ...item, answers: [...item.answers, answer], loading: false } : item) } : session));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Something went wrong.");
      setSessions((existing) => existing.map((session) => session.id === sessionId ? { ...session, turns: session.turns.map((item) => item.id === turn.id ? { ...item, loading: false } : item) } : session));
    }
  }

  async function compareAnswers(turn: Turn) {
    if (turn.answers.length < 2 || turn.comparing) return;
    const [first, second] = turn.answers;
    setError(""); updateSession((session) => ({ ...session, turns: session.turns.map((item) => item.id === turn.id ? { ...item, comparing: true } : item) }));
    try {
      const response = await fetch(`${API_BASE_URL}/v1/route`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: turn.question, comparison: { first: { model: first.model, answer: first.answer }, second: { model: second.model, answer: second.answer } } }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || "The comparison could not be completed.");
      updateSession((session) => ({ ...session, turns: session.turns.map((item) => item.id === turn.id ? { ...item, comparison: body as ComparisonResponse, comparing: false } : item) }));
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Something went wrong."); updateSession((session) => ({ ...session, turns: session.turns.map((item) => item.id === turn.id ? { ...item, comparing: false } : item) })); }
  }

  const newChat = () => { const session = newSession(); setSessions((existing) => [session, ...existing]); setActiveSessionId(session.id); setQuery(""); setError(""); };

  return <div className="app-layout">
    <aside className={`sidebar ${sidebarOpen ? "" : "collapsed"}`}>
      <div className="sidebar-brand"><span className="brand-mark"><Network size={18} /></span><strong>Veyra</strong><button onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={17} /></button></div>
      <button className="new-chat" onClick={newChat}><MessageSquarePlus size={17} /> New chat</button>
      <div className="sidebar-label">Conversations</div>
      <div className="chat-list">{sessions.map((session) => <button key={session.id} className={session.id === activeSessionId ? "active" : ""} onClick={() => setActiveSessionId(session.id)}><span>{session.title}</span><small>{session.turns.length || "New"}</small></button>)}</div>
      <div className="model-library"><div className="sidebar-label">Models</div><p>Pick one for manual control, or leave automatic routing on.</p><select value={manualModel ?? "auto"} onChange={(event) => setManualModel(event.target.value === "auto" ? null : event.target.value)} aria-label="Active model"><option value="auto">Automatic routing (recommended)</option>{MODELS.map((model) => <option key={model.id} value={model.id}>{model.name} — {model.use}</option>)}</select>{manualModelInfo && <div className="manual-note"><b>Manual mode on</b><span>{manualModelInfo.name} is active</span><button onClick={() => setManualModel(null)}>Return to automatic</button></div>}</div>
    </aside>
    <main className="workspace">
      <header className="topbar"><button className="menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><PanelLeft size={20} /></button><div className="workspace-title"><span className="online"><i /> Online</span>{manualModelInfo ? <span className="active-model">Manual: {manualModelInfo.name}</span> : <span className="active-model">Automatic routing</span>}</div></header>
      {activeSession?.turns.length === 0 && <section className="intro"><div className="eyebrow"><Sparkles size={14} /> Intelligent multi-model workspace</div><h1>Think freely.<br /><em>Route precisely.</em></h1><p>Veyra keeps your conversation together, finds the right free model automatically, and lets you take control whenever you need it.</p></section>}
      <section className="conversation">{activeSession?.turns.map((turn) => <TurnView key={turn.id} turn={turn} onAlternative={askAnotherModel} onCompare={compareAnswers} />)}</section>
      {error && <section className="error-card" role="alert"><strong>Request unavailable.</strong> {error}</section>}
      <form className="prompt-box" onSubmit={submit}><textarea value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder={manualModelInfo ? `Message Veyra using ${manualModelInfo.name}…` : "Message Veyra…"} aria-label="Your question" rows={1} /><button type="submit" disabled={!query.trim() || isLoading}>{isLoading ? <LoaderCircle className="spin" size={18} /> : <ArrowUp size={18} />}</button></form>
    </main>
  </div>;
}

function TurnView({ turn, onAlternative, onCompare }: { turn: Turn; onAlternative: (turn: Turn, model: string) => void; onCompare: (turn: Turn) => void }) {
  const alternatives = useMemo(() => MODELS.filter((model) => !turn.answers.some((answer) => answer.model === model.id)), [turn.answers]);
  const [choice, setChoice] = useState("");
  return <div className="turn"><article className="message user-message"><span className="avatar user-avatar"><UserRound size={16} /></span><div><span className="message-label">You</span><p>{turn.question}</p></div></article>
    {turn.answers.map((answer, index) => <article className="message assistant-message" key={`${answer.model}-${index}`}><span className="avatar bot-avatar"><Bot size={17} /></span><div className="answer-content"><div className="answer-topline"><span className="message-label">Veyra <b>· {answer.provider}</b></span><button onClick={() => navigator.clipboard.writeText(answer.answer)} aria-label="Copy answer"><Copy size={14} /></button></div><div className="model-row"><code>{answer.model}</code><Confidence value={answer.confidence} />{answer.fallback_used && <span className="fallback">Fallback used</span>}</div><div className="answer-text"><ReactMarkdown remarkPlugins={[remarkGfm]}>{answer.answer}</ReactMarkdown></div><p className="routing-note"><CheckCircle2 size={14} /> {answer.routing_reason}</p></div></article>)}
    {turn.loading && <article className="message assistant-message"><span className="avatar bot-avatar"><Bot size={17} /></span><div className="typing"><LoaderCircle className="spin" size={16} /> Finding the best route…</div></article>}
    {turn.answers.length > 0 && <section className="second-opinion"><div><span className="section-kicker">Second opinion</span><h2>Try a different model</h2></div><div className="model-picker"><select value={choice} onChange={(event) => setChoice(event.target.value)} aria-label="Choose alternate model"><option value="">Select a model…</option>{alternatives.map((model) => <option key={model.id} value={model.id}>{model.name} — {model.use}</option>)}</select><button onClick={() => { if (choice) { onAlternative(turn, choice); setChoice(""); } }} disabled={!choice || turn.loading}><ArrowUp size={16} /> Ask model</button></div></section>}
    {turn.answers.length >= 2 && <section className="compare-callout"><div><GitCompareArrows size={21} /><div><h2>Compare these answers</h2><p>Evaluates the real responses, not the task–model match score.</p></div></div><button onClick={() => onCompare(turn)} disabled={turn.comparing}>{turn.comparing ? <LoaderCircle className="spin" size={16} /> : <GitCompareArrows size={16} />} Compare</button></section>}
    {turn.comparison && <article className="comparison"><span className="section-kicker">Neutral comparison</span><p>{turn.comparison.comparison}</p><small>Evaluated by {turn.comparison.evaluator_model}</small></article>}
  </div>;
}

export default App;
