import { Controller, Get, Header, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { RepositoriesService } from './repositories.service';
import { ListRepositoriesQueryDto } from './dto/list-repositories.dto';
import { HistoryQueryDto } from './dto/history-query.dto';

/** Cache de leitura local; não dispara coleta externa (docs/API.md). */
const CACHE_HEADER = 'public, max-age=60, stale-while-revalidate=300';

@Controller('repositories')
export class RepositoriesController {
  constructor(@Inject(RepositoriesService) private readonly repositories: RepositoriesService) {}

  @Get()
  @Header('Cache-Control', CACHE_HEADER)
  list(@Query() query: ListRepositoriesQueryDto) {
    return this.repositories.list(query);
  }

  @Get(':owner/:name')
  @Header('Cache-Control', CACHE_HEADER)
  async detail(@Param('owner') owner: string, @Param('name') name: string) {
    const repo = await this.repositories.getDetail(owner, name);
    if (!repo) throw new NotFoundException(`${owner}/${name} não é monitorado`);
    return repo;
  }

  @Get(':owner/:name/history')
  @Header('Cache-Control', CACHE_HEADER)
  async history(@Param('owner') owner: string, @Param('name') name: string, @Query() query: HistoryQueryDto) {
    const history = await this.repositories.getHistory(owner, name, query.window);
    if (!history) throw new NotFoundException(`${owner}/${name} não é monitorado`);
    return history;
  }
}
