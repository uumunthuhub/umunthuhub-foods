import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { CopilotService } from './copilot.service.js';
import { GeminiAiProvider } from './providers/gemini-ai.provider.js';
import { FallbackAiProvider } from './providers/fallback-ai.provider.js';

@Module({
  controllers: [AiController],
  providers: [AiService, CopilotService, GeminiAiProvider, FallbackAiProvider],
  exports: [AiService, CopilotService],
})
export class AiModule {}
