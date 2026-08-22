import { Module } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { GithubModule } from './github/github.module';
import { CollectorModule } from './collector/collector.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { ScoringModule } from './scoring/scoring.module';
import { RepositoriesModule } from './repositories/repositories.module';
import { AnalyticsModule } from './analytics/analytics.module';

@Module({
  imports: [
    PrismaModule,
    // API pública sem auth (docs/ARQUITETURA.md) — throttle global por IP.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    // Uma vez só na raiz — CollectorModule e DiscoveryModule só consomem
    // SchedulerRegistry, não reimportam forRoot().
    ScheduleModule.forRoot(),
    HealthModule,
    GithubModule,
    ScoringModule,
    CollectorModule,
    DiscoveryModule,
    RepositoriesModule,
    AnalyticsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
