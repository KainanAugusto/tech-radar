import { Module } from '@nestjs/common';
import { GithubService } from './github.service';
import { DataJobLeaseService } from './data-job-lease.service';

@Module({
  providers: [GithubService, DataJobLeaseService],
  exports: [GithubService, DataJobLeaseService],
})
export class GithubModule {}
