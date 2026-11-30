import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordRequest {
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  @MinLength(8)
  currentPassword!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  @MinLength(8)
  newPassword!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  @MinLength(8)
  newPasswordConfirmation!: string;
}
