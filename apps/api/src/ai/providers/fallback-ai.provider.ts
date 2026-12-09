import { Injectable } from '@nestjs/common';
import type {
  AiCompletionRequest,
  AiCompletionResult,
  AiProvider,
} from '../ai-provider.interface.js';

@Injectable()
export class FallbackAiProvider implements AiProvider {
  readonly providerId = 'fallback';

  isConfigured(): boolean {
    return true;
  }

  async complete(request: AiCompletionRequest): Promise<AiCompletionResult> {
    const fallbackPayload = {
      status: 'fallback',
      message:
        'AI provider is currently unavailable; returning deterministic fallback response.',
      summary: request.userPrompt.slice(0, 160),
    };

    return {
      text: request.requireJson
        ? JSON.stringify(fallbackPayload)
        : fallbackPayload.message,
      structured: request.requireJson ? fallbackPayload : null,
      provider: this.providerId,
      model: 'deterministic-fallback-v1',
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      isFallback: true,
    };
  }
}
