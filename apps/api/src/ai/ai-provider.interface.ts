export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
  requireJson?: boolean;
}

export interface AiCompletionResult {
  text: string;
  structured?: Record<string, unknown> | unknown[] | null;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  isFallback: boolean;
}

export interface AiProvider {
  readonly providerId: string;
  isConfigured(): boolean;
  complete(request: AiCompletionRequest): Promise<AiCompletionResult>;
}
