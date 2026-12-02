import { Injectable, Logger } from '@nestjs/common';
import {
  CreateEmailPayload,
  IEmailProviderPort,
} from '../../application/ports/email-provider.port';
import { Resend } from 'resend';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ResendEmailProviderAdapter implements IEmailProviderPort {
  private readonly logger: Logger = new Logger('Resend');

  private provider!: Resend;
  private from!: string;
  private replyTo!: string;

  public constructor(private readonly configService: ConfigService) {
    this.provider = new Resend(
      this.configService.getOrThrow<string>('RESEND_API'),
    );

    this.from = this.configService.getOrThrow<string>('RESEND_FROM');
    this.replyTo = this.configService.getOrThrow<string>('RESEND_REPLY_TO');
  }

  public async send(payload: CreateEmailPayload): Promise<void> {
    const { data, error } = await this.provider.emails.send({
      from: this.from,
      replyTo: this.replyTo,
      ...payload,
    });

    if (error) {
      this.logger.error(`Failed to send email: ${error.message}`);
      throw new Error(error.message);
    }

    this.logger.log(`Email ${data?.id} has been sent`);
  }
}
