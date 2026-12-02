import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { MikroAccount } from './infrastructure/entities/mikro-account.entity';
import { ACCOUNTS_REPOSITORY } from './domain/accounts.repository';
import { MikroAccountsRepository } from './infrastructure/repositories/mikro-accounts.repository';
import { LoginHandler } from './application/commands/login/login.handler';
import { RegisterHandler } from './application/commands/register/register.handler';
import { AuthenticationController } from './presentation/authentication/authentication.controller';
import { CREATE_USER_PORT } from './application/commands/register/ports/create-user.port';
import { CreateUserAdapter } from './infrastructure/adapters/create-user.adapter';
import { CREATE_CUSTOMER_PORT } from './application/commands/register/ports/create-customer.port';
import { CreateCustomerAdapter } from './infrastructure/adapters/create-customer.adapter';
import { GET_USER_BY_EMAIL_PORT } from './application/ports/get-user-by-email.port';
import { GetUserByEmailAdapter } from './infrastructure/adapters/get-user-by-email.adapter';
import { SIGN_TOKEN_PORT } from './application/ports/sign-token.port';
import { JwtSignTokenAdapter } from './infrastructure/adapters/jwt-sign-token.adapter';
import { REFRESH_TOKEN_STORE_PORT } from './application/ports/refresh-token-store.port';
import { RedisRefreshTokenStorePort } from './infrastructure/adapters/redis-refresh-token-store.adapter';
import { REFRESH_TOKEN_VERIFY_PORT } from './application/commands/refresh-token/ports/refresh-token-verify.port';
import { JwtRefreshTokenVerifyAdapter } from './infrastructure/adapters/jwt-refresh-token-verify.adapter';
import { RefreshTokenHandler } from './application/commands/refresh-token/refresh-token.handler';
import { GET_USER_BY_ID_PORT } from './application/commands/refresh-token/ports/get-user-by-id-port';
import { GetUserByIdAdapter } from './infrastructure/adapters/get-user-by-id.adapter';
import { SecurityModule } from '../../shared/modules/security/security.module';
import { ChangePasswordHandler } from './application/commands/change-password/change-password.handler';
import { LogoutHandler } from './application/commands/logout/logout.handler';
import { GET_EMPLOYMENT_STATUS_PORT } from './application/ports/get-employment-status.port';
import { GetEmploymentStatusAdapter } from './infrastructure/adapters/get-employment-status.adapter';
import { ResetPasswordHandler } from './application/commands/reset-password/reset-password.handler';
import { CREATE_OTP_PORT } from './application/ports/create-otp.port';
import { CreateOtpAdapter } from './infrastructure/adapters/create-otp.adapter';
import { OTP_STORE_PORT } from './application/ports/otp-store.port';
import { RedisOtpStoreAdapter } from './infrastructure/adapters/redis-otp-store.adapter';
import { RequestPasswordResetHandler } from './application/commands/request-password-reset/request-password-reset.handler';

@Module({
  imports: [MikroOrmModule.forFeature([MikroAccount]), SecurityModule],
  providers: [
    { provide: ACCOUNTS_REPOSITORY, useClass: MikroAccountsRepository },
    { provide: CREATE_USER_PORT, useClass: CreateUserAdapter },
    { provide: CREATE_CUSTOMER_PORT, useClass: CreateCustomerAdapter },
    { provide: GET_USER_BY_EMAIL_PORT, useClass: GetUserByEmailAdapter },
    { provide: GET_USER_BY_ID_PORT, useClass: GetUserByIdAdapter },
    {
      provide: GET_EMPLOYMENT_STATUS_PORT,
      useClass: GetEmploymentStatusAdapter,
    },
    { provide: SIGN_TOKEN_PORT, useClass: JwtSignTokenAdapter },
    { provide: REFRESH_TOKEN_STORE_PORT, useClass: RedisRefreshTokenStorePort },
    {
      provide: REFRESH_TOKEN_VERIFY_PORT,
      useClass: JwtRefreshTokenVerifyAdapter,
    },
    { provide: CREATE_OTP_PORT, useClass: CreateOtpAdapter },
    { provide: OTP_STORE_PORT, useClass: RedisOtpStoreAdapter },
    LoginHandler,
    RegisterHandler,
    RefreshTokenHandler,
    RequestPasswordResetHandler,
    ResetPasswordHandler,
    ChangePasswordHandler,
    LogoutHandler,
  ],
  controllers: [AuthenticationController],
  exports: [ACCOUNTS_REPOSITORY],
})
export class AuthenticationModule {}
