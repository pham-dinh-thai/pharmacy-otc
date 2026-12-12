import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import {
  INVENTORIES_REPOSITORY,
  type IInventoriesRepository,
} from '../../domain/inventories.repository';

/**
 * Đồng bộ trạng thái lô ngay khi ứng dụng khởi động. Các lần đọc danh sách/chi
 * tiết lô cũng đồng bộ lại nên không cần cron; nếu không ai mở trang, trạng
 * thái trong DB sẽ được cập nhật ở lần đọc hoặc ghi kế tiếp.
 */
@Injectable()
export class BatchStatusSynchronizer implements OnApplicationBootstrap {
  private readonly logger = new Logger(BatchStatusSynchronizer.name);

  public constructor(
    @Inject(INVENTORIES_REPOSITORY)
    private readonly inventoriesRepository: IInventoriesRepository,
  ) {}

  public async onApplicationBootstrap(): Promise<void> {
    try {
      await this.inventoriesRepository.syncBatchStatuses();
    } catch (error) {
      this.logger.warn(
        `Could not sync batch statuses on startup: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
