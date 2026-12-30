import { Injectable } from '@nestjs/common';
import { EntityManager, TransactionPropagation } from '@mikro-orm/core';
import { IUnitOfWork } from './unit-of-work';

@Injectable()
export class MikroUnitOfWork implements IUnitOfWork {
  public constructor(private readonly entityManager: EntityManager) {}

  /**
   * REQUIRED: chạy transaction mới ở lớp ngoài cùng; các lệnh con gọi lồng bên
   * trong thì tham gia transaction hiện tại (không tạo savepoint/fork/flush thừa).
   */
  public run<T>(work: () => Promise<T>): Promise<T> {
    return this.entityManager.transactional(work, {
      propagation: TransactionPropagation.REQUIRED,
    });
  }
}
