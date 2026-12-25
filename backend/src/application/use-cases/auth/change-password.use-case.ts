import { Inject, Injectable } from '@nestjs/common';
import {
  UserRepository,
  USER_REPOSITORY,
  PasswordHashService,
  PASSWORD_HASH_SERVICE,
  EntityNotFoundError,
  ValidationError,
} from '../../../domain';

export interface ChangePasswordInput {
  userId: string;
  /** パスワード設定済みのアカウントでは必須。 */
  currentPassword?: string;
  newPassword: string;
}

/**
 * ログイン中の本人によるパスワード変更。
 * Google 連携だけのアカウント（パスワード未設定）は、現在のパスワード無しで新しく設定できる。
 */
@Injectable()
export class ChangePasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(PASSWORD_HASH_SERVICE)
    private readonly passwordHashService: PasswordHashService,
  ) {}

  async execute(input: ChangePasswordInput): Promise<void> {
    const user = await this.userRepository.findById(input.userId);
    if (!user) {
      throw new EntityNotFoundError('User', input.userId);
    }

    if (user.password) {
      const matches =
        !!input.currentPassword &&
        (await this.passwordHashService.compare(input.currentPassword, user.password));
      if (!matches) {
        throw new ValidationError('現在のパスワードが正しくありません');
      }
    }

    user.changePassword(await this.passwordHashService.hash(input.newPassword));
    await this.userRepository.save(user);
  }
}
