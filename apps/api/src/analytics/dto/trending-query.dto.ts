import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export class TrendingQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn([7, 30])
  window: 7 | 30 = 30;

  @IsOptional()
  @Type(() => Number)
  @IsIn(Array.from({ length: 100 }, (_, i) => i + 1))
  limit = 20;
}
