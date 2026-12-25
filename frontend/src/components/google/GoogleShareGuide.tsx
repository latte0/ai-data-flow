'use client';

// 会議の画面に置く案内: Google スライドなどを読み込めるように、どのアカウントを招待すればよいか。
import { useEffect, useState } from 'react';
import { Check, Copy, HardDrive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  SHARE_ACCOUNT_LABEL,
  listGoogleShareAccounts,
  recommendShareAccount,
  type GoogleShareAccount,
} from '@/lib/google-share';

export function GoogleShareGuide({ projectId }: { projectId: string }) {
  const [accounts, setAccounts] = useState<GoogleShareAccount[] | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    listGoogleShareAccounts(projectId).then(
      (list) => active && setAccounts(list),
      () => active && setAccounts(null),
    );
    return () => {
      active = false;
    };
  }, [projectId]);

  if (!accounts) return null;
  const account = recommendShareAccount(accounts);
  const others = accounts.filter((item) => item !== account);

  const copy = async () => {
    if (!account) return;
    await navigator.clipboard.writeText(account.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      aria-label="Google のファイルを読み込むための招待"
      className="rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3 text-sm text-gray-700"
    >
      <h2 className="flex items-center gap-2 font-semibold text-gray-900">
        <HardDrive className="h-4 w-4 text-blue-600" />
        Google スライド・ドキュメント・スプレッドシートを読み込むには
      </h2>
      {account ? (
        <>
          <p className="mt-1.5">
            ファイル（またはフォルダ）の「共有」を開き、次のアカウントを「閲覧者」として追加してください。
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="select-all break-all rounded border border-blue-200 bg-white px-2 py-1 text-xs text-gray-900">
              {account.email}
            </code>
            <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => void copy()}>
              {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
              {copied ? 'コピーしました' : 'アドレスをコピー'}
            </Button>
            <span className="text-xs text-gray-500">{SHARE_ACCOUNT_LABEL[account.kind]}</span>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            追加したあと、ファイルの URL をミーティングドキュメントに貼ると、本文とタブを取り込めます。
            {others.length > 0 &&
              ` すでに ${others.map((item) => item.email).join('、')}（接続済みのアカウント）が開けるファイルは、招待しなくても読み込めます。`}
          </p>
        </>
      ) : (
        <p className="mt-1.5">
          招待するアカウントがまだありません。ミーティングドキュメントで Google の URL を開き、「Google
          Driveと連携」で接続するか、管理者にサービスアカウントの設定を依頼してください。
        </p>
      )}
    </section>
  );
}
