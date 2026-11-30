import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { HandlePaymentIpnCommand } from '../../application/commands/handle-payment-ipn/handle-payment-ipn.command';
import { SepayIpnValidator } from '../../infrastructure/sepay/sepay-ipn.validator';
import { SepayIpnGuard } from './sepay-ipn.guard';

@Controller('payments')
@UseGuards(SepayIpnGuard)
export class SepayIpnController {
  public constructor(
    private readonly commandBus: CommandBus,
    private readonly validator: SepayIpnValidator,
  ) {}

  @Post('ipn/sepay')
  @HttpCode(HttpStatus.OK)
  public async handle(@Body() body: unknown): Promise<{ success: true }> {
    await this.commandBus.execute(
      new HandlePaymentIpnCommand(this.validator.validate(body)),
    );

    return { success: true };
  }
}
