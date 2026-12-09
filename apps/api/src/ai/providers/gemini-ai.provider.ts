import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AiCompletionRequest,
  AiCompletionResult,
  AiProvider,
} from '../ai-provider.interface.js';

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

@Injectable()
export class GeminiAiProvider implements AiProvider {
  readonly providerId = 'gemini';
  private readonly logger = new Logger(GeminiAiProvider.name);
  private readonly baseUrl =
    'https://generativelanguage.googleapis.com/v1beta/models';

  constructor(private readonly config: ConfigService) {}

  private get apiKey(): string {
    return this.config.get<string>('GEMINI_API_KEY') ?? '';
  }

  private get defaultModel(): string {
    return this.config.get<string>('AI_MODEL') ?? 'gemini-2.5-flash';
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async complete(request: AiCompletionRequest): Promise<AiCompletionResult> {
    const model = request.model ?? this.defaultModel;
    const url = `${this.baseUrl}/${model}:generateContent?key=${this.apiKey}`;

    const body = {
      systemInstruction: {
        parts: [{ text: request.systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: request.userPrompt }],
        },
      ],
      generationConfig: {
        temperature: request.temperature ?? 0.2,
        ...(request.requireJson && { responseMimeType: 'application/json' }),
      },
    };

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      this.logger.warn(`Gemini API error ${resp.status}: ${errText}`);
      throw new Error(`Gemini API failed with status ${resp.status}`);
    }

    const json = (await resp.json()) as GeminiRestResponse;
    const text =
      json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    const promptTokens = json.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = json.usageMetadata?.candidatesTokenCount ?? 0;
    const totalTokens =
      json.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;

    // Conservative Flash-tier estimate ($0.15 / 1M input, $0.60 / 1M output)
    const estimatedCostUsd =
      Math.round(
        ((promptTokens * 0.15 + completionTokens * 0.6) / 1_000_000) *
          1_000_000,
      ) / 1_000_000;

    let structured: Record<string, unknown> | unknown[] | null = null;
    if (request.requireJson && text) {
      structured = JSON.parse(text) as Record<string, unknown> | unknown[];
    }

    return {
      text,
      structured,
      provider: this.providerId,
      model,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd,
      isFallback: false,
    };
  }
}
