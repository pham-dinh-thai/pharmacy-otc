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
 * Đồng bộ cột `status` trong DB khi ứng dụng khởi động. Các lần nhập/xuất/kiểm kê
 * cũng tự cập nhật trạng thái lô, còn đường đọc danh sách/chi tiết tính trạng thái
 * hiệu dụng theo hạn dùng hiện tại mà không phải UPDATE DB.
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
