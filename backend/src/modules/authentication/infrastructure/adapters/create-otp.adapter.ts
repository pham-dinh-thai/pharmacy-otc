import { Injectable } from '@nestjs/common';
import { ICreateOtpPort } from '../../application/ports/create-otp.port';
import crypto from 'crypto';

@Injectable()
export class CreateOtpAdapter implements ICreateOtpPort {
  public generateSixDigitsOtp(): number {
    return crypto.randomInt(100000, 999999);
  }
}
