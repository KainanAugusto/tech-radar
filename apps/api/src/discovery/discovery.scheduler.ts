import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { loadEnv } from '../config/env';
import { DiscoveryService } from './discovery.service';

/**
 * Adiantado da Fase 4 para a Fase 1 de propósito: Hidden Gems só existe
 * ~14 dias depois da primeira rodada de discovery, e o job não depende do
 * frontend. Ver ADR-0006.
 */
@Injectable()
export class DiscoveryScheduler implements OnModuleInit {
  private readonly logger = new Logger(DiscoveryScheduler.name);

  constructor(
    @Inject(SchedulerRegistry) private readonly scheduler: SchedulerRegistry,
    @Inject(DiscoveryService) private readonly discovery: DiscoveryService,
  ) {}

  onModuleInit(): void {
    const { DISCOVERY_CRON } = loadEnv();
    if (!DISCOVERY_CRON) {
      this.logger.warn('DISCOVERY_CRON vazio — discovery semanal desligado (use `pnpm discover` manualmente)');
      return;
    }

    const job = new CronJob(DISCOVERY_CRON, () => {
      this.discovery.discoverWeekly().catch((err) => {
        this.logger.error(`Discovery semanal falhou: ${err instanceof Error ? err.message : String(err)}`);
      });
    });

    this.scheduler.addCronJob('discovery-weekly', job);
    job.start();
    this.logger.log(`Cron de discovery registrado: "${DISCOVERY_CRON}" (UTC)`);
  }
}
