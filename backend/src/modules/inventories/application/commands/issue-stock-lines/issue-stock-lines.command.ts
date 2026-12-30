import { Command } from '@nestjs/cqrs';
import type { ActorHeaders } from '../../../../../shared/types/actor-headers';
import type { IssueStockResult } from '../issue-stock/issue-stock.command';

export type IssueStockLineInput = {
  productId: string;
  quantity: number;
};

export type IssueStockLinesResult = {
  /** Kết quả xuất kho theo đúng thứ tự `lines` đầu vào. */
  results: IssueStockResult[];
};

export class IssueStockLinesCommand extends Command<IssueStockLinesResult> {
  public constructor(
    public readonly lines: IssueStockLineInput[],
    public readonly headers: ActorHeaders,
  ) {
    super();
  }
}
