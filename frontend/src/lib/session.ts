const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5021'

/**
 * ログイン切れ（自分の API が 401 を返した）を見張り、見つけたら onExpired を呼ぶ。
 *
 * API の呼び出しは画面ごとに直接 fetch しているため、1か所で気づけるよう window.fetch を包む。
 * 応答は加工せず、呼び出し元の処理はそのまま続く。返り値の関数で元に戻す。
 * /api/auth/* のログイン・登録の 401 は「パスワード違い」なので対象にしない（/auth/me は対象）。
 */
export function watchSessionExpiry(onExpired: () => void): () => void {
  const original = window.fetch
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const res = await original.apply(window, args)
    if (res.status === 401) {
      const input = args[0]
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const path = url.startsWith(`${API_URL}/api/`) ? url.slice(`${API_URL}/api`.length) : null
      if (path && (!path.startsWith('/auth/') || path.startsWith('/auth/me'))) onExpired()
    }
    return res
  }
  return () => {
    window.fetch = original
  }
}

/** ログイン情報を消してログイン画面へ移る（読み込み直すので、画面に残った前の情報も消える）。 */
export function backToLogin(): void {
  localStorage.removeItem('accessToken')
  window.location.href = '/login'
}
