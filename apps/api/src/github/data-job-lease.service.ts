import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Um único job consumidor de GitHub, inclusive quando disparado por CLI. */
@Injectable()
export class DataJobLeaseService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async acquire(): Promise<string | null> {
    const key = 'github-sync';
    await this.prisma.dataJobLease.deleteMany({ where: { key, expiresAt: { lte: new Date() } } });
    const owner = randomUUID();
    try {
      await this.prisma.dataJobLease.create({
        data: { key, owner, expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000) },
      });
      return owner;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
      throw error;
    }
  }

  async release(owner: string): Promise<void> {
    await this.prisma.dataJobLease.deleteMany({ where: { key: 'github-sync', owner } });
  }
}
