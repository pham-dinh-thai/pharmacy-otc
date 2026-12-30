import { Injectable, NotFoundException } from '@nestjs/common';
import { IAccountsRepository } from '../../domain/accounts.repository';
import { EntityManager } from '@mikro-orm/postgresql';
import { Account } from '../../domain/account.aggregate';
import { AccountMapper } from '../mappers/account.mapper';
import { MikroAccount } from '../entities/mikro-account.entity';

@Injectable()
export class MikroAccountsRepository implements IAccountsRepository {
  public constructor(private readonly entityManager: EntityManager) {}

  public async findByUserId(userId: string): Promise<Account | null> {
    const mikroAccount = await this.entityManager.findOne(MikroAccount, {
      userId,
    });

    return mikroAccount ? AccountMapper.toDomain(mikroAccount) : null;
  }

  public async findByUserIds(userIds: string[]): Promise<Map<string, Account>> {
    if (userIds.length === 0) return new Map();

    const mikroAccounts = await this.entityManager.find(MikroAccount, {
      userId: { $in: userIds },
    });

    return new Map(
      mikroAccounts.map((mikroAccount) => {
        const account = AccountMapper.toDomain(mikroAccount);
        return [account.getUserId(), account] as const;
      }),
    );
  }

  public async findByUserIdOrFail(userId: string): Promise<Account> {
    const account = await this.findByUserId(userId);

    if (!account) {
      throw new NotFoundException(`Account with userId ${userId} not found`);
    }

    return account;
  }

  public create(account: Account): Account {
    const mikroAccount = AccountMapper.toMikroOrm(account);

    this.entityManager.insert(mikroAccount);

    return account;
  }

  public async update(account: Account): Promise<void> {
    const mikroAccount = await this.entityManager.findOne(MikroAccount, {
      id: account.getId(),
      userId: account.getUserId(),
    });

    if (!mikroAccount) {
      throw new NotFoundException(`Account id ${account.getId()} not found`);
    }

    this.entityManager.assign(mikroAccount, {
      password: account.getPassword(),
      isActive: account.getIsActive(),
      mustChangePassword: account.getMustChangePassword(),
      updatedAt: account.getUpdatedAt(),
    });
  }
}
