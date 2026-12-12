import { IsIn, IsISO8601, IsOptional, Matches } from 'class-validator';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class SalesReportRequest {
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'from must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'to must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  to?: string;

  @IsOptional()
  @IsIn(['day', 'month'])
  groupBy: 'day' | 'month' = 'day';
}
