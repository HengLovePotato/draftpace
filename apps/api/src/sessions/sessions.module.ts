import { Module } from '@nestjs/common';
import { MilestonesModule } from '../milestones/milestones.module.js';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';

@Module({
  imports: [MilestonesModule],
  controllers: [SessionsController],
  providers: [SessionsService],
})
export class SessionsModule {}
