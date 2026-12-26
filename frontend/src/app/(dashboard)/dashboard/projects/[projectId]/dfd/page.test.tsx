import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import type { DfdCanvasProps } from '@/components/dfd/DfdCanvas';
import ProjectDfdPage from './page';

const { nav, canvas, io } = vi.hoisted(() => ({
  nav: { push: vi.fn(), query: '' },
  canvas: { props: null as unknown },
  io: { props: null as unknown },
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ projectId: 'p1' }),
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.query),
}));
// jsdom では図を描けないため、キャンバスに渡した内容だけを見る
vi.mock('@/components/dfd/DfdCanvas', () => ({
  DfdCanvas: (props: DfdCanvasProps) => {
    canvas.props = props;
    return <div data-testid="canvas">{props.diagram.title}</div>;
  },
}));
vi.mock('@/components/io/ExportImportButton', () => ({
  ExportImportButton: (props: unknown) => {
    io.props = props;
    return null;
  },
}));
vi.mock('@/components/dfd/InformationTypeRegistry', () => ({ InformationTypeRegistry: () => null }));
vi.mock('@/components/share/ShareLinkDialog', () => ({ ShareLinkDialog: () => null }));
vi.mock('@/components/ui/manual-dialog', () => ({ ManualButton: () => null }));

const node = { id: 'n1', kind: 'FUNCTION', label: '受注', number: '1-1', positionX: 0, positionY: 0 };
const project = { id: 'd-all', projectId: 'p1', flowId: null, title: '全体の図', nodes: [{ ...node, refFlowId: 'f1' }], flows: [], unlinkedDataStoreCount: 0 };
const detail = { ...project, id: 'd-f1', flowId: 'f1', title: '受注の図', nodes: [node] };

let calls: string[];
beforeEach(() => {
  calls = [];
  nav.push.mockClear();
  nav.query = '';
  canvas.props = null;
  io.props = null;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace(/^.*\/api\//, '');
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      const body = path.endsWith('/annotations')
        ? []
        : path.startsWith('business-flows/f1/dfd')
          ? detail
          : path.startsWith('projects/p1/dfd')
            ? project
            : { objects: [], relations: [] };
      return new Response(JSON.stringify(body));
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const page = (
  <ReadOnlyProvider value={{ canEdit: true, level: 'EDIT', loading: false }}>
    <ProjectDfdPage />
  </ReadOnlyProvider>
);
const props = () => canvas.props as DfdCanvasProps;
const jsonIo = () => io.props as { getExport: () => Promise<unknown>; onImport: (b: unknown) => Promise<unknown> };

describe('DFD', () => {
  it('全体の図で処理を開くと、同じ画面の中でその業務フローの図へ移る', async () => {
    render(page);
    expect(await screen.findByTestId('canvas')).toHaveTextContent('全体の図');
    expect(screen.getByRole('heading', { name: 'DFD（第1レベル）' })).toBeInTheDocument();
    props().onFunctionOpen?.('f1');
    expect(nav.push).toHaveBeenCalledWith('/dashboard/projects/p1/dfd?flow=f1');
  });

  it('業務フローを指定すると、そのフローの図を読み、全体の図と業務フローへ戻れる', async () => {
    nav.query = 'flow=f1';
    render(page);
    expect(await screen.findByTestId('canvas')).toHaveTextContent('受注の図');
    expect(calls).toContain('GET business-flows/f1/dfd');
    expect(calls).not.toContain('GET projects/p1/dfd');
    expect(screen.getByRole('heading', { name: 'DFD（第2レベル）' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'プロジェクト全体のDFD' })).toHaveAttribute('href', '/dashboard/projects/p1/dfd');
    expect(screen.getByRole('link', { name: '業務フローを開く' })).toHaveAttribute('href', '/dashboard/projects/p1/flows/f1');
  });

  it('業務フローの図では、再生成・書き出し・取り込みもそのフローだけを対象にする', async () => {
    nav.query = 'flow=f1';
    render(page);
    await screen.findByTestId('canvas');
    calls.length = 0;
    await act(async () => {
      await props().onRegenerate?.();
      await jsonIo().getExport();
      await jsonIo().onImport({ version: 1 });
    });
    expect(calls).toEqual([
      'POST business-flows/f1/dfd',
      'GET business-flows/f1/dfd/json',
      'PUT business-flows/f1/dfd/json',
    ]);
  });

  it('図を切り替えると、前の図を残さずに読み直す', async () => {
    nav.query = 'flow=f1';
    const { rerender } = render(page);
    expect(await screen.findByTestId('canvas')).toHaveTextContent('受注の図');
    nav.query = '';
    rerender(
      <ReadOnlyProvider value={{ canEdit: true, level: 'EDIT', loading: false }}>
        <ProjectDfdPage />
      </ReadOnlyProvider>,
    );
    expect(screen.queryByText('受注の図')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('canvas')).toHaveTextContent('全体の図'));
  });
});
