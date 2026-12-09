import { Module } from '@nestjs/common';
import { WhiteLabelController } from './whitelabel.controller.js';
import { WhiteLabelService } from './whitelabel.service.js';

@Module({
  controllers: [WhiteLabelController],
  providers: [WhiteLabelService],
  exports: [WhiteLabelService],
})
export class WhiteLabelModule {}
