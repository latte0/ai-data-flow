import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * パスワード変更リクエストDTO（新しいパスワードの条件は登録時と同じ）
 */
export class ChangePasswordRequestDto {
  @ApiPropertyOptional({ description: '現在のパスワード（パスワード設定済みのアカウントでは必須）' })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiProperty({ example: 'password123', description: '新しいパスワード（8文字以上）' })
  @IsString()
  @MinLength(8, { message: 'パスワードは8文字以上で入力してください' })
  @MaxLength(100, { message: 'パスワードは100文字以内で入力してください' })
  newPassword: string;
}
