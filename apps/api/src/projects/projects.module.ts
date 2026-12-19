import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DayOff, Project, WritingSession } from '../database/entities.js';
import { MilestonesModule } from '../milestones/milestones.module.js';
import { ProgressService } from './progress.service.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Project, WritingSession, DayOff]), MilestonesModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProgressService],
  exports: [ProgressService],
})
export class ProjectsModule {}
