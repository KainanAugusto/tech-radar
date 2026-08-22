import { Module } from '@nestjs/common';
import { GithubModule } from '../github/github.module';
import { ScoringModule } from '../scoring/scoring.module';
import { CollectorService } from './collector.service';
import { CollectorScheduler } from './collector.scheduler';

/**
 * `ScheduleModule.forRoot()` (necessário para SchedulerRegistry) entra uma
 * única vez em AppModule — não repetir aqui.
 */
@Module({
  imports: [GithubModule, ScoringModule],
  providers: [CollectorService, CollectorScheduler],
  exports: [CollectorService],
})
export class CollectorModule {}
