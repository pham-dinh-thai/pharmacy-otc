import { Injectable } from '@nestjs/common';
import { IOtpStorePort } from '../../application/ports/otp-store.port';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { OtpNotFoundOrExpiredException } from '../../domain/exceptions/authentication.exceptions';

@Injectable()
export class RedisOtpStoreAdapter implements IOtpStorePort {
  public constructor(
    @InjectRedis()
    private readonly redis: Redis,
  ) {}

  public async save(email: string, otp: number): Promise<void> {
    await this.redis.set(this.keyOf(email), otp.toString(), 'EX', 5 * 60);
  }

  public async getOrThrows(email: string): Promise<number> {
    const otp = await this.redis.get(this.keyOf(email));

    if (!otp) {
      throw new OtpNotFoundOrExpiredException();
    }

    return Number(otp);
  }

  public async delete(email: string): Promise<void> {
    await this.redis.del(this.keyOf(email));
  }

  private keyOf(email: string): string {
    return `otp:${email.trim().toLowerCase()}`;
  }
}
