import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { loadEnv } from '../config/env';
import { CollectorService } from './collector.service';

/**
 * Cron dinâmico (string vinda do .env), não @Cron() estático — a expressão
 * não é conhecida em tempo de compilação. COLLECT_CRON vazio desliga o
 * agendamento (uso só via CLI, ex.: dev local) — ver .env.example.
 */
@Injectable()
export class CollectorScheduler implements OnModuleInit {
  private readonly logger = new Logger(CollectorScheduler.name);

  constructor(
    @Inject(SchedulerRegistry) private readonly scheduler: SchedulerRegistry,
    @Inject(CollectorService) private readonly collector: CollectorService,
  ) {}

  onModuleInit(): void {
    const { COLLECT_CRON } = loadEnv();
    if (!COLLECT_CRON) {
      this.logger.warn('COLLECT_CRON vazio — coleta diária desligada (use `pnpm collect` manualmente)');
      return;
    }

    const job = new CronJob(COLLECT_CRON, () => {
      this.collector.collectDaily().catch((err) => {
        this.logger.error(`Coleta diária falhou: ${err instanceof Error ? err.message : String(err)}`);
      });
    });

    this.scheduler.addCronJob('collect-daily', job);
    job.start();
    this.logger.log(`Cron de coleta diária registrado: "${COLLECT_CRON}" (UTC)`);
  }
}
