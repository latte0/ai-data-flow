'use client';

/**
 * 「残り 3 人を表示」のような、見える量だけを変える文字のボタン。
 * 閲覧だけの人の画面では <fieldset disabled> が button を無効にするため、span で作る。
 */
export function TextToggle({ onToggle, children }: { onToggle: () => void; children: React.ReactNode }) {
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onToggle();
      }}
      className="cursor-pointer rounded text-xs text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary"
    >
      {children}
    </span>
  );
}
