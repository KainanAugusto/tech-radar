import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export class HistoryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn([30, 90, 365])
  window: 30 | 90 | 365 = 30;
}
