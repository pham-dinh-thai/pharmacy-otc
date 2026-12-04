import { Module } from '@nestjs/common';
import { UsersController } from './presentation/users/users.controller';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { USERS_REPOSITORY } from './domain/users.repository';
import { MikroUsersRepository } from './infrastructure/repositories/mikro-users.repository';
import { CreateUserHandler } from './application/commands/create-user/create-user.handler';
import { MikroUser } from './infrastructure/entities/mikro-user.entity';
import { ChangeUserEmailHandler } from './application/commands/change-user-email/change-user-email.handler';
import { GetUserByEmailHandler } from './application/queries/get-user-by-email/get-user-by-email.handler';
import { GetUserByIdHandler } from './application/queries/get-user-by-id/get-user-by-id.handler';
import { AuthorizationModule } from '../authorization/authorization.module';
import { AssignRoleHandler } from './application/commands/assign-role/assign-role.handler';
import { RemoveRoleHandler } from './application/commands/remove-role/remove-role.handler';
import { CreateUserService } from './application/services/create-user.service';
import { CreateUserByAdminHandler } from './application/commands/create-user-by-admin/create-user-by-admin.handler';
import { SecurityModule } from '../../shared/modules/security/security.module';
import { GetUserRoleIdsHandler } from './application/queries/get-user-role-ids/get-user-role-ids.handler';
import { AuthenticationModule } from '../authentication/authentication.module';
import { DeactivateUserHandler } from './application/commands/deactivate-user/deactivate-user.handler';
import { ReactivateUserHandler } from './application/commands/reactivate-user/reactivate-user.handler';
import { IsUserExistsByEmailHandler } from './application/queries/is-user-exists-by-email/exists-by-email.handler';

@Module({
  controllers: [UsersController],
  imports: [
    MikroOrmModule.forFeature([MikroUser]),
    AuthorizationModule,
    SecurityModule,
    AuthenticationModule,
  ],
  providers: [
    { provide: USERS_REPOSITORY, useClass: MikroUsersRepository },
    CreateUserService,
    CreateUserHandler,
    CreateUserByAdminHandler,
    ChangeUserEmailHandler,
    GetUserByEmailHandler,
    GetUserByIdHandler,
    AssignRoleHandler,
    RemoveRoleHandler,
    GetUserRoleIdsHandler,
    DeactivateUserHandler,
    ReactivateUserHandler,
    IsUserExistsByEmailHandler,
  ],
  exports: [USERS_REPOSITORY, CreateUserService],
})
export class UsersModule {}
