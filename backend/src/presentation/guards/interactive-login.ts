import { ForbiddenError } from '../../domain';
import { CurrentUserPayload } from '../decorators/current-user.decorator';

/**
 * 画面からのログイン（ログインJWT）かどうか。
 *   - APIキー（sk_）… JwtAuthGuard が apiKeyId を載せる
 *   - ユーザー追従トークン（kind:"user-api"）… scopeOrgId を必ず載せる（スコープ無しでも null）
 * どちらも付いていないものだけが画面ログイン。
 */
export function isInteractiveLogin(user: CurrentUserPayload): boolean {
  return !user.apiKeyId && !user.apiKeyRole && user.scopeOrgId === undefined;
}

/**
 * 鍵・トークンの発行、メンバー、アカウント、会社設定など「権限そのもの」を変える操作の入口。
 * APIキーやトークンで通すと、範囲を絞って渡した鍵から広い権限を作れてしまうため、画面ログインに限る。
 */
export function assertInteractiveLogin(user: CurrentUserPayload): void {
  if (isInteractiveLogin(user)) return;
  throw new ForbiddenError(
    'この操作は画面からログインして行ってください（APIキー・APIトークンでは実行できません）',
  );
}
