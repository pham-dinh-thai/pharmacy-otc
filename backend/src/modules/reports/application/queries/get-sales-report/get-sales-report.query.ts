import { BadRequestException } from '@nestjs/common';
import { Query } from '@nestjs/cqrs';
import { SalesReportReadModel } from './sales-report.read-model';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const REPORT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

function todayInReportZone(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TIME_ZONE,
  }).format(new Date());
}

function currentMonthStart(): string {
  return `${todayInReportZone().slice(0, 7)}-01`;
}

function currentDate(): string {
  return todayInReportZone();
}

/** Mặc định báo cáo tháng hiện tại; ngày truyền vào phải là YYYY-MM-DD hợp lệ. */
export class GetSalesReportQuery extends Query<SalesReportReadModel> {
  public readonly from: string;
  public readonly to: string;

  public constructor(
    from?: string | null,
    to?: string | null,
    public readonly groupBy: 'day' | 'month' = 'day',
  ) {
    super();

    const resolvedTo = to ?? currentDate();
    const resolvedFrom =
      from ?? (to ? `${resolvedTo.slice(0, 7)}-01` : currentMonthStart());

    if (
      !DATE_PATTERN.test(resolvedFrom) ||
      !DATE_PATTERN.test(resolvedTo) ||
      Number.isNaN(Date.parse(resolvedFrom)) ||
      Number.isNaN(Date.parse(resolvedTo))
    ) {
      throw new BadRequestException('Report dates must be valid YYYY-MM-DD');
    }

    if (resolvedFrom > resolvedTo) {
      throw new BadRequestException(
        'Report start date must not be after end date',
      );
    }

    this.from = resolvedFrom;
    this.to = resolvedTo;
  }
}
