import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * プロジェクト更新リクエストDTO（渡した項目だけ変更。条件は作成時と同じ）
 */
export class UpdateProjectRequestDto {
  @ApiPropertyOptional({ example: 'ECサイト', description: 'プロジェクト名' })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'プロジェクト名は2文字以上で入力してください' })
  @MaxLength(100, { message: 'プロジェクト名は100文字以内で入力してください' })
  name?: string;

  @ApiPropertyOptional({ example: 'ec-site', description: 'スラッグ（会社の中で一意の識別子）' })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'スラッグは2文字以上で入力してください' })
  @MaxLength(100, { message: 'スラッグは100文字以内で入力してください' })
  @Matches(/^[a-z0-9-]+$/, {
    message: 'スラッグは英小文字、数字、ハイフンのみ使用できます',
  })
  slug?: string;

  @ApiPropertyOptional({ description: '説明（null/空文字でクリア）', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: '説明は500文字以内で入力してください' })
  description?: string | null;
}
