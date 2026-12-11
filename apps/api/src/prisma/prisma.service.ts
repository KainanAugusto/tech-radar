import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Única porta para o banco (ARQUITETURA.md). Todo acesso a dado passa por aqui —
 * sem SQL cru fora de agregação de ranking (mediana por linguagem).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Conectado ao Postgres');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
