import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { loadEnv } from '../config/env';
import { AppModule } from '../app.module';
import { DiscoveryService } from '../discovery/discovery.service';

/**
 * `pnpm discover` ou `pnpm discover -- --dry-run`.
 *
 * `console.*` aqui, não `Logger` do Nest: `createApplicationContext(...,
 * { logger: false })` desativa o Logger do Nest **no processo inteiro**
 * (é estático), então `new Logger(...).log(...)` some silenciosamente.
 */
async function main() {
  loadEnv();
  const dryRun = process.argv.includes('--dry-run');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const discovery = app.get(DiscoveryService);

  const summary = await discovery.discoverWeekly({ dryRun });
  console.log(JSON.stringify(summary, null, 2));

  await app.close();
}

main().catch((err) => {
  console.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
  process.exit(1);
});
