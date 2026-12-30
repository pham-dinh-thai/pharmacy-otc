import { describe, expect, it, jest } from '@jest/globals';
import type { EntityManager } from '@mikro-orm/core';
import { TransactionPropagation } from '@mikro-orm/core';
import { MikroUnitOfWork } from './mikro-unit-of-work';

describe('MikroUnitOfWork', () => {
  it('uses REQUIRED propagation so nested runs join the active transaction without savepoints', async () => {
    const transactional = jest.fn<
      (
        work: () => Promise<unknown>,
        options?: { propagation?: TransactionPropagation },
      ) => Promise<unknown>
    >((work) => work());

    const uow = new MikroUnitOfWork({
      transactional,
    } as unknown as EntityManager);

    const work = jest.fn(() => Promise.resolve('ok'));
    await expect(uow.run(work)).resolves.toBe('ok');

    expect(transactional).toHaveBeenCalledTimes(1);
    expect(transactional.mock.calls[0][1]).toEqual({
      propagation: TransactionPropagation.REQUIRED,
    });
    expect(work).toHaveBeenCalledTimes(1);
  });
});
