import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import { applyCharterPatch } from '@/lib/charter-details';
import type { ProjectCharter } from '@/lib/pmbok';
import BackgroundPage from './page';

vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/components/ui/manual-dialog', () => ({ ManualButton: () => null }));
vi.mock('@/components/io/ProjectBundleIo', () => ({ ProjectBundleIo: () => null }));

const LONG = '昔から入っている長い文章です。\n\n・1つ目\n・2つ目';
let saved: ProjectCharter | null;
let puts: unknown[];
let failNext: boolean;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  puts = [];
  failNext = false;
  saved = null;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/charter') && init?.method === 'PUT') {
        const patch = JSON.parse(String(init.body));
        puts.push(patch);
        if (failNext) {
          failNext = false;
          return json({}, 500);
        }
        saved = applyCharterPatch(saved, patch);
        return json(saved);
      }
      if (url.endsWith('/charter')) return json(saved);
      if (url.endsWith('/charter/related')) {
        return json({ requirements: 4, gaps: 12, gapsOutOfScope: 2, constraints: 3, assumptions: 1, budgetConstraints: 1, milestones: 5, risks: 6, kpis: 7 });
      }
      if (url.endsWith('/stakeholders')) {
        return json([{ id: 's1', projectId: 'p1', name: '田中', order: 0 }]);
      }
      return json([]);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function open(canEdit = true) {
  render(
    <ReadOnlyProvider value={{ canEdit, level: canEdit ? 'EDIT' : 'VIEW', loading: false }}>
      <BackgroundPage />
    </ReadOnlyProvider>,
  );
  await screen.findByLabelText('背景のまとめ');
}

describe('背景・目的ページ', () => {
  it('昔の文章（details が null）をそのまま見せ、開いただけでは何も保存しない', async () => {
    saved = { ...applyCharterPatch(null, { background: LONG, scopeIn: '調達' }), details: null };
    await open();
    const box = screen.getByLabelText('背景のまとめ');
    expect(box).toHaveValue(LONG);
    await userEvent.click(box);
    await userEvent.tab();
    expect(puts).toEqual([]);
    expect(screen.getByLabelText('きっかけ・経緯')).toHaveValue('');
    expect(screen.getByLabelText('範囲')).toHaveValue('調達');
  });

  it('小項目を書くと、その項目だけを保存し、昔の文章には触れない', async () => {
    saved = applyCharterPatch(null, { background: LONG });
    await open();
    await userEvent.type(screen.getByLabelText('なぜ今やるのか'), '3月に退職');
    await userEvent.tab();
    await waitFor(() => expect(puts).toEqual([{ details: { background: { whyNow: '3月に退職' } } }]));
    expect(saved?.background).toBe(LONG);
  });

  it('範囲・対象外・予算・スポンサー・承認者を編集できる。空にすると null を送る', async () => {
    saved = applyCharterPatch(null, { scopeOut: '販売管理' });
    await open();
    await userEvent.clear(screen.getByLabelText('対象外'));
    await userEvent.tab();
    await userEvent.type(screen.getByLabelText('予算'), '1,800万円');
    await userEvent.tab();
    await userEvent.selectOptions(screen.getByLabelText('スポンサー'), 's1');
    await userEvent.selectOptions(screen.getByLabelText('承認者'), 's1');
    await waitFor(() =>
      expect(puts).toEqual([
        { scopeOut: null },
        { budgetNote: '1,800万円' },
        { sponsorStakeholderId: 's1' },
        { approverStakeholderId: 's1' },
      ]),
    );
  });

  it('人・もの・金の9マスと、2つの表がある', async () => {
    await open();
    for (const name of ['人のASIS', '人のTOBE', '人のGAP', 'もののASIS', 'もののGAP', '金のASIS', '金のGAP']) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    await userEvent.type(screen.getByLabelText('金のGAP'), '700万円');
    await userEvent.tab();
    await waitFor(() => expect(puts).toEqual([{ details: { resources: { money: { gap: '700万円' } } } }]));
    expect(screen.getByRole('button', { name: '目標を追加' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '基準を追加' })).toBeInTheDocument();
  });

  it('記入のようすが、書くたびに変わる', async () => {
    await open();
    const nav = screen.getByRole('navigation', { name: '記入のようす' });
    expect(within(nav).getByRole('link', { name: /人・もの・金/ })).toHaveTextContent('0/9');
    await userEvent.type(screen.getByLabelText('人のASIS'), '2人');
    await userEvent.tab();
    await waitFor(() =>
      expect(within(nav).getByRole('link', { name: /人・もの・金/ })).toHaveTextContent('1/9'),
    );
  });

  it('保存に失敗したら赤い帯で知らせ、書いた文章を残し、もう一度保存できる', async () => {
    await open();
    failNext = true;
    const box = screen.getByLabelText('目的のまとめ');
    await userEvent.type(box, '消えては困る');
    await userEvent.tab();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('背景・目的の保存に失敗しました');
    expect(box).toHaveValue('消えては困る');
    await userEvent.click(within(alert).getByRole('button', { name: 'もう一度保存' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(saved?.purpose).toBe('消えては困る');
  });

  it('読み込めなかったときは、空の入力欄を出さない', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 500)));
    render(<BackgroundPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('背景・目的の読み込みに失敗しました');
    expect(screen.queryByLabelText('背景のまとめ')).toBeNull();
  });

  it('ほかの画面で管理している項目は、件数とリンクだけを出す', async () => {
    await open();
    const link = await screen.findByRole('link', { name: /主なリスク.*6件/ });
    expect(link).toHaveAttribute('href', '/dashboard/projects/p1/risk-management');
    expect(screen.getByRole('link', { name: /GAP（課題）.*12件（うちスコープ外 2件）/ })).toBeInTheDocument();
  });

  it('閲覧だけの権限では、読めるが書けない', async () => {
    saved = applyCharterPatch(null, { background: LONG });
    await open(false);
    expect(screen.getByLabelText('背景のまとめ')).toBeDisabled();
    expect(screen.getByLabelText('背景のまとめ')).toHaveValue(LONG);
    expect(screen.getByLabelText('スポンサー')).toBeDisabled();
    expect(screen.queryByRole('button', { name: '目標を追加' })).toBeNull();
    expect(screen.queryByRole('button', { name: '人を追加' })).toBeNull();
  });
});
