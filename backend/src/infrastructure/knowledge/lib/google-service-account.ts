import { createSign } from 'node:crypto';

/**
 * Google のサービスアカウント（人ではなくシステム用のアカウント）。
 *
 * 会議の資料などを読むとき、利用者は Google 側の「共有」でこのアドレスを閲覧者に追加する。
 * 鍵は環境変数 GOOGLE_SA_KEY_B64（鍵 JSON を base64 にしたもの。ipro-bot と同じ形式）で渡す。
 * 両方に同じ鍵を設定すれば、1回の招待で Brain Pro と IPROくんの両方が読める。
 */
export interface GoogleServiceAccount {
  email: string;
  privateKey: string;
}

const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const DRIVE_READONLY = 'https://www.googleapis.com/auth/drive.readonly';

/** 未設定・壊れた値なら null（この機能だけを無効にし、他の Google 連携は動かす）。 */
export function loadServiceAccount(raw: string | undefined): GoogleServiceAccount | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const json = value.startsWith('{') ? value : Buffer.from(value, 'base64').toString('utf8');
    const parsed = JSON.parse(json) as { client_email?: string; private_key?: string };
    if (!parsed.client_email || !parsed.private_key) return null;
    return { email: parsed.client_email, privateKey: parsed.private_key };
  } catch {
    return null;
  }
}

/** アクセストークンと引き換えるための署名つき JWT（RFC 7523）。 */
export function signServiceAccountAssertion(
  account: GoogleServiceAccount,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = [
    encode({ alg: 'RS256', typ: 'JWT' }),
    encode({
      iss: account.email,
      scope: DRIVE_READONLY,
      aud: TOKEN_ENDPOINT,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  ].join('.');
  return `${body}.${createSign('RSA-SHA256').update(body).sign(account.privateKey, 'base64url')}`;
}
