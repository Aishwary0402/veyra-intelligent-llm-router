export type TaskType = "coding" | "writing" | "summarization" | "translation" | "reasoning";

export interface RouteResponse {
  response_type: "answer";
  answer: string;
  task: TaskType;
  provider: string;
  model: string;
  routing_reason: string;
  confidence: number;
  fallback_used: boolean;
}

export interface ComparisonResponse {
  response_type: "comparison";
  evaluator_model: string;
  comparison: string;
}
