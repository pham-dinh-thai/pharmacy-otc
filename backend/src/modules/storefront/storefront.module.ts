import { Module } from '@nestjs/common';
import { STOREFRONT_REPOSITORY } from './domain/storefront.repository';
import { MikroStorefrontRepository } from './infrastructure/repositories/mikro-storefront.repository';
import { StorefrontService } from './application/storefront.service';
import { StorefrontController } from './presentation/storefront.controller';

@Module({
  controllers: [StorefrontController],
  providers: [
    StorefrontService,
    { provide: STOREFRONT_REPOSITORY, useClass: MikroStorefrontRepository },
  ],
  exports: [StorefrontService],
})
export class StorefrontModule {}
