'use client';

import { Button } from '@/components/ui/button';
import { useReadOnly } from '@/components/read-only-context';
import { Plus, Save, Loader2, Check } from 'lucide-react';

/** 分析ツール共通のツールバー（行追加・保存・保存ステータス）。 */
export function SheetToolbar({
  onAdd,
  onSave,
  saving,
  savedAt,
  error,
  addLabel = '行を追加',
}: {
  onAdd: () => void;
  onSave: () => void;
  saving: boolean;
  savedAt: number | null;
  /** 読み込み・保存の失敗メッセージ（あれば表示する） */
  error?: string | null;
  addLabel?: string;
}) {
  const { canEdit } = useReadOnly();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
      <Button
        variant="outline"
        size="sm"
        onClick={() => onAdd()}
        disabled={!canEdit}
        className="gap-1.5"
      >
        <Plus className="h-4 w-4" />
        {addLabel}
      </Button>
      <Button
        size="sm"
        // クリックイベントを保存関数の引数に渡さない（保存データと取り違えるため）
        onClick={() => onSave()}
        disabled={saving || !canEdit}
        className="bg-blue-600 hover:bg-blue-700 gap-1.5"
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : savedAt ? (
          <Check className="h-4 w-4" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        {saving ? '保存中...' : savedAt ? '保存しました' : '保存'}
      </Button>
    </div>
  );
}
