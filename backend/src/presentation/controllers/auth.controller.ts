import { Controller, Post, Patch, Body, Get, HttpCode, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { IsOptional, IsString, ValidateIf } from 'class-validator';
import {
  RegisterUserUseCase,
  LoginUserUseCase,
  GetCurrentUserUseCase,
  UpdateCurrentUserUseCase,
  LoginWithGoogleUseCase,
  ChangePasswordUseCase,
} from '../../application';
import {
  RegisterRequestDto,
  RegisterResponseDto,
  LoginRequestDto,
  LoginResponseDto,
  GoogleLoginRequestDto,
  ChangePasswordRequestDto,
} from '../dto';
import { Public } from '../decorators/public.decorator';
import { CurrentUser, CurrentUserPayload } from '../decorators/current-user.decorator';
import { assertInteractiveLogin } from '../guards/interactive-login';

/** プロフィール（表示名・アイコン）更新DTO。 */
class UpdateMeRequestDto {
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  name?: string | null;

  /** アイコンURL（外部URL or data URL）。null/空で頭文字デフォルトに戻す。 */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  avatarUrl?: string | null;
}

@ApiTags('認証')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly loginUserUseCase: LoginUserUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase,
    private readonly updateCurrentUserUseCase: UpdateCurrentUserUseCase,
    private readonly loginWithGoogleUseCase: LoginWithGoogleUseCase,
    private readonly changePasswordUseCase: ChangePasswordUseCase,
  ) {}

  @Post('register')
  @Public()
  @ApiOperation({ summary: 'ユーザー登録' })
  @ApiResponse({ status: 201, description: '登録成功', type: RegisterResponseDto })
  @ApiResponse({ status: 400, description: 'バリデーションエラー' })
  @ApiResponse({ status: 409, description: 'メールアドレスが既に使用されています' })
  async register(@Body() dto: RegisterRequestDto): Promise<RegisterResponseDto> {
    const result = await this.registerUserUseCase.execute({
      email: dto.email,
      password: dto.password,
      name: dto.name,
    });
    return result;
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'ログイン' })
  @ApiResponse({ status: 200, description: 'ログイン成功', type: LoginResponseDto })
  @ApiResponse({ status: 401, description: '認証エラー' })
  async login(@Body() dto: LoginRequestDto): Promise<LoginResponseDto> {
    const result = await this.loginUserUseCase.execute({
      email: dto.email,
      password: dto.password,
    });
    return result;
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: '現在のユーザー情報取得' })
  @ApiResponse({ status: 200, description: '成功' })
  @ApiResponse({ status: 401, description: '認証エラー' })
  async getCurrentUser(@CurrentUser() user: CurrentUserPayload) {
    const result = await this.getCurrentUserUseCase.execute({
      userId: user.id,
    });
    return result;
  }

  @Patch('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'プロフィール（表示名・アイコン）を更新' })
  @ApiResponse({ status: 200, description: '成功' })
  @ApiResponse({ status: 401, description: '認証エラー' })
  async updateCurrentUser(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateMeRequestDto,
  ) {
    assertInteractiveLogin(user);
    return this.updateCurrentUserUseCase.execute({
      userId: user.id,
      name:
        dto.name === undefined ? undefined : (dto.name?.trim() || null),
      avatarUrl:
        dto.avatarUrl === undefined
          ? undefined
          : (dto.avatarUrl?.trim() || null),
    });
  }

  @Post('change-password')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'パスワード変更（画面ログインのみ）' })
  @ApiResponse({ status: 200, description: '成功' })
  @ApiResponse({ status: 400, description: '現在のパスワードが違う、または新しいパスワードが短い' })
  @ApiResponse({ status: 403, description: 'APIキー・APIトークンでは実行できない' })
  async changePassword(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ChangePasswordRequestDto,
  ): Promise<{ success: true }> {
    assertInteractiveLogin(user);
    await this.changePasswordUseCase.execute({
      userId: user.id,
      currentPassword: dto.currentPassword,
      newPassword: dto.newPassword,
    });
    return { success: true };
  }

  @Post('google')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Googleログイン/サインアップ' })
  @ApiResponse({ status: 200, description: 'ログイン成功' })
  @ApiResponse({ status: 401, description: 'Google認証エラー' })
  @ApiResponse({ status: 503, description: 'Googleログインが無効' })
  async google(@Body() dto: GoogleLoginRequestDto) {
    if (!process.env.GOOGLE_CLIENT_ID) {
      throw new ServiceUnavailableException('Googleログインは現在無効です');
    }
    return this.loginWithGoogleUseCase.execute({
      idToken: dto.idToken,
      inviteToken: dto.inviteToken,
    });
  }
}

