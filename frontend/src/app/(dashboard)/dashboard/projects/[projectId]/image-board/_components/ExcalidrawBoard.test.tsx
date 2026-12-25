import { Component } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';

type El = { id: string; version: number; isDeleted?: boolean };

// 本物の Excalidraw と同じく、アンマウント時に scene / files を空へ差し替えるスタブ。
// （0.18 の componentWillUnmount は `this.scene = new Scene(); this.files = {}` を行う）
const canvas = vi.hoisted(() => ({ change: (_els: unknown[], _files?: unknown) => {} }));

vi.mock('@excalidraw/excalidraw/index.css', () => ({}));
vi.mock('@excalidraw/excalidraw', () => ({
  getSceneVersion: (els: El[]) => els.reduce((s, e) => s + e.version, 0),
  Excalidraw: class extends Component<any> {
    elements: El[] = this.props.initialData?.elements ?? [];
    files: Record<string, unknown> = this.props.initialData?.files ?? {};
    appState = { viewBackgroundColor: '#ffffff' };
    componentDidMount() {
      this.props.excalidrawAPI?.({
        getSceneElements: () => this.elements.filter((e) => !e.isDeleted),
        getFiles: () => this.files,
        getAppState: () => this.appState,
      });
      canvas.change = (els, files) => {
        this.elements = els as El[];
        if (files) this.files = files as Record<string, unknown>;
        this.props.onChange(this.elements, this.appState, this.files);
      };
    }
    componentWillUnmount() {
      this.elements = [];
      this.files = {};
    }
    render() {
      return null;
    }
  },
}));

const update = vi.hoisted(() => vi.fn());
vi.mock('@/lib/image-board', () => ({ imageBoardApi: { update } }));

import ExcalidrawBoard from './ExcalidrawBoard';

const savedElements = () =>
  update.mock.calls.map(([, patch]) => (patch.scene.elements as El[]).map((e) => e.id));

describe('ExcalidrawBoard の自動保存', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    update.mockReset();
    update.mockResolvedValue({});
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const mount = (readOnly = false) =>
    render(<ExcalidrawBoard boardId="b1" initialScene={null} readOnly={readOnly} />);

  it('保存済みのボードを離れても、空のシーンで上書きしない', async () => {
    const view = mount();
    act(() => canvas.change([{ id: 'a', version: 1 }]));
    await act(async () => vi.advanceTimersByTimeAsync(900));
    expect(savedElements()).toEqual([['a']]);

    view.unmount();
    expect(savedElements()).toEqual([['a']]);
  });

  it('保存待ちのままボードを離れたら、最後に描いた内容（画像を含む）を保存する', () => {
    const view = mount();
    act(() => canvas.change([{ id: 'a', version: 1 }], { f1: { dataURL: 'x' } }));
    view.unmount();
    expect(savedElements()).toEqual([['a']]);
    expect(update.mock.calls[0][1].scene.files).toEqual({ f1: { dataURL: 'x' } });
  });

  it('利用者が全部消したときは空のシーンを保存する', async () => {
    const view = mount();
    act(() => canvas.change([{ id: 'a', version: 1 }]));
    act(() => canvas.change([{ id: 'a', version: 2, isDeleted: true }]));
    view.unmount();
    expect(savedElements()).toEqual([[]]);
  });

  it('保存に失敗したままボードを離れたら、もう一度だけ保存を試みる', async () => {
    update.mockRejectedValueOnce(new Error('offline'));
    const view = mount();
    act(() => canvas.change([{ id: 'a', version: 1 }]));
    await act(async () => vi.advanceTimersByTimeAsync(900));
    view.unmount();
    expect(savedElements()).toEqual([['a'], ['a']]);
  });

  it('閲覧のみのときは保存しない', () => {
    const view = mount(true);
    act(() => canvas.change([{ id: 'a', version: 1 }]));
    view.unmount();
    expect(update).not.toHaveBeenCalled();
  });
});
