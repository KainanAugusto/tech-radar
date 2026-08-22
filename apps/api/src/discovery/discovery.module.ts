import { Module } from '@nestjs/common';
import { GithubModule } from '../github/github.module';
import { DiscoveryService } from './discovery.service';
import { DiscoveryScheduler } from './discovery.scheduler';

/** `ScheduleModule.forRoot()` entra uma única vez em AppModule — não repetir aqui. */
@Module({
  imports: [GithubModule],
  providers: [DiscoveryService, DiscoveryScheduler],
  exports: [DiscoveryService],
})
export class DiscoveryModule {}
