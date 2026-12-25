import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SheetToolbar } from './sheet-toolbar';

describe('SheetToolbar', () => {
  it('保存ボタンはクリックイベントを onSave に渡さない', () => {
    const onSave = vi.fn();
    render(
      <SheetToolbar onAdd={() => {}} onSave={onSave} saving={false} savedAt={null} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /保存/ }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith();
  });

  it('保存エラーを画面に表示する', () => {
    render(
      <SheetToolbar
        onAdd={() => {}}
        onSave={() => {}}
        saving={false}
        savedAt={null}
        error="保存に失敗しました"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('保存に失敗しました');
  });
});
