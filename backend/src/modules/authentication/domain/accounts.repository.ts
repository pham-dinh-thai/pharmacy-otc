import { Account } from './account.aggregate';

export interface IAccountsRepository {
  findByUserId(userId: string): Promise<Account | null>;

  findByUserIds(userIds: string[]): Promise<Map<string, Account>>;

  findByUserIdOrFail(userId: string): Promise<Account>;

  create(account: Account): Account;

  update(account: Account): Promise<void>;
}

export const ACCOUNTS_REPOSITORY = 'IAccountsRepository';
