// Google のファイルを読み込めるように、共有（閲覧者として招待）するアカウント。
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5021';

export type GoogleShareAccount = {
  kind: 'SERVICE_ACCOUNT' | 'CONNECTED_ACCOUNT';
  email: string;
};

export const SHARE_ACCOUNT_LABEL: Record<GoogleShareAccount['kind'], string> = {
  SERVICE_ACCOUNT: 'サービスアカウント',
  CONNECTED_ACCOUNT: 'このプロジェクトに接続した Google アカウント',
};

export async function listGoogleShareAccounts(projectId: string): Promise<GoogleShareAccount[]> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
  const res = await fetch(`${API_URL}/api/projects/${projectId}/google-share-accounts`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('招待するアカウントを取得できませんでした');
  return ((await res.json()) as { accounts: GoogleShareAccount[] }).accounts;
}

/** どれか1つを招待すれば読める。迷わないように、招待する1件を選んで返す（残りは候補として見せる）。 */
export function recommendShareAccount(accounts: GoogleShareAccount[]): GoogleShareAccount | null {
  return accounts.find((account) => account.kind === 'SERVICE_ACCOUNT') ?? accounts[0] ?? null;
}
