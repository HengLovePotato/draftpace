import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DayOff } from '../database/entities.js';
import { DaysOffController } from './days-off.controller.js';
import { DaysOffService } from './days-off.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([DayOff])],
  controllers: [DaysOffController],
  providers: [DaysOffService],
})
export class DaysOffModule {}
