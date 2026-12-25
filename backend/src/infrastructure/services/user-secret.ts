import { CryptoService } from './crypto.service';

/**
 * 個人設定（UserSetting）に保存する秘密の値の暗号化。
 *
 * この列には、暗号化を入れる前に保存された平文も残っている。見分けられるように
 * 暗号文には印を付け、印の無い値は平文としてそのまま読む（次に保存したとき暗号化される）。
 */
const SEALED_PREFIX = 'enc:v1:';

export function sealUserSecret(crypto: Pick<CryptoService, 'encrypt'>, plain: string): string {
  return SEALED_PREFIX + crypto.encrypt(plain);
}

/** 保存値を平文に戻す。未設定・復号できない（鍵が変わった等）ときは null。 */
export function openUserSecret(
  crypto: Pick<CryptoService, 'decrypt'>,
  stored: string | null | undefined,
): string | null {
  if (!stored) return null;
  if (!stored.startsWith(SEALED_PREFIX)) return stored;
  try {
    return crypto.decrypt(stored.slice(SEALED_PREFIX.length));
  } catch {
    return null;
  }
}
