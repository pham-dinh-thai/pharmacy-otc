import { Command } from '@nestjs/cqrs';

export type ReceiveStockLineInput = {
  lotNumber: string;
  productId: string;
  quantity: number;
  unitCost: string;
  expiresAt: Date;
  batchId?: string;
};

export type ReceiveStockLinesResult = {
  /** batchId của từng dòng đầu vào (theo đúng thứ tự `lines`). */
  batchIds: string[];
};

export class ReceiveStockLinesCommand extends Command<ReceiveStockLinesResult> {
  public constructor(
    public readonly lines: ReceiveStockLineInput[],
    public readonly createdBy: string,
  ) {
    super();
  }
}
