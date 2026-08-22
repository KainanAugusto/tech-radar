import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { CATEGORIES, SORT_OPTIONS } from '@tech-radar/shared';
import type { Category, SortOption } from '@tech-radar/shared';

/** `sort` é um enum fechado — nunca nome de coluna arbitrário (docs/API.md). */
export class ListRepositoriesQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsIn(CATEGORIES)
  category?: Category;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minStars?: number;

  @IsOptional()
  @IsIn(SORT_OPTIONS)
  sort: SortOption = 'growth';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) // teto imposto no servidor (docs/API.md) — cliente não pode pedir mais
  perPage = 25;
}
