import { describe, expect, it } from 'vitest';
import {
  applyCharterPatch,
  charterProgress,
  describeCharterChange,
  normalizeDetails,
} from './charter-details';
import type { ProjectCharter } from './pmbok';

const charter = (over: Partial<ProjectCharter> = {}): ProjectCharter => ({
  id: 'c1',
  projectId: 'p1',
  background: null,
  purpose: null,
  successCriteria: null,
  scopeIn: null,
  scopeOut: null,
  budgetNote: null,
  approverStakeholderId: null,
  sponsorStakeholderId: null,
  details: null,
  createdAt: '',
  updatedAt: '',
  ...over,
});

describe('normalizeDetails（読み込んだ JSON を、画面で使う形にそろえる）', () => {
  it.each([null, undefined, {}, [], 'x', { background: 'x', resources: null, success: { criteria: {} } }])(
    '空・壊れた値 %j でも、すべての項目が空文字でそろう',
    (raw) => {
      const d = normalizeDetails(raw);
      expect(d.background).toEqual({ trigger: '', environment: '', problem: '', whyNow: '' });
      expect(d.purpose).toEqual({ strategy: '', outcome: '', goals: [] });
      expect(d.success).toEqual({ criteria: [] });
      expect(d.resources.money).toEqual({ asis: '', tobe: '', gap: '' });
    },
  );

  it('書かれている値を残し、id の無い行は落とす', () => {
    const d = normalizeDetails({
      purpose: { goals: [{ id: 'g1', goal: '減らす' }, { goal: 'id なし' }] },
      resources: { people: { gap: '2人足りない' } },
    });
    expect(d.purpose.goals).toEqual([
      { id: 'g1', goal: '減らす', metric: '', current: '', target: '', due: '' },
    ]);
    expect(d.resources.people.gap).toBe('2人足りない');
  });
});

describe('applyCharterPatch（送る前・送信中の入力を画面に重ねる）', () => {
  it('渡した項目だけが変わり、ほかの文章はそのまま残る', () => {
    const before = charter({
      background: '長い文章\n2行目',
      details: { background: { trigger: '元', whyNow: '残る' } },
    });
    const after = applyCharterPatch(before, { details: { background: { trigger: '新' } } });
    expect(after.background).toBe('長い文章\n2行目');
    expect(normalizeDetails(after.details).background).toMatchObject({ trigger: '新', whyNow: '残る' });
  });

  it('まだ何も保存されていない案件にも重ねられる', () => {
    expect(applyCharterPatch(null, { scopeIn: '調達' }).scopeIn).toBe('調達');
  });

  it('表は行ごとに、足す・渡した列だけ変える・消す', () => {
    const row = (id: string, goal: string) => ({ purpose: { goals: [{ id, goal }] } });
    let c = applyCharterPatch(null, { details: row('a', 'A') });
    c = applyCharterPatch(c, { details: row('b', 'B') });
    c = applyCharterPatch(c, { details: { purpose: { goals: [{ id: 'a', due: '3月' }] } } });
    expect(normalizeDetails(c.details).purpose.goals).toMatchObject([
      { id: 'a', goal: 'A', due: '3月' },
      { id: 'b', goal: 'B' },
    ]);
    c = applyCharterPatch(c, { details: { purpose: { goals: [{ id: 'a', deleted: true }] } } });
    expect(normalizeDetails(c.details).purpose.goals.map((g) => g.id)).toEqual(['b']);
  });
});

describe('charterProgress（記入のようす）', () => {
  it('何も無ければすべて 0', () => {
    expect(charterProgress(null)).toEqual({
      background: { filled: 0, total: 5 },
      purpose: { filled: 0, total: 4 },
      success: { filled: 0, total: 2 },
      resources: { filled: 0, total: 9 },
      scope: { filled: 0, total: 3 },
    });
  });

  it('昔からの文章も1つに数え、空白だけの欄と空の行は数えない', () => {
    const p = charterProgress(
      charter({
        background: '長い文章',
        successCriteria: '   ',
        budgetNote: '1,800万円',
        details: {
          background: { trigger: 'x', problem: ' ' },
          purpose: { goals: [{ id: 'g', goal: '' }] },
          success: { criteria: [{ id: 's', criterion: '月2件以下' }] },
          resources: { people: { asis: 'x', gap: 'y' } },
        },
      }),
    );
    expect(p.background.filled).toBe(2);
    expect(p.purpose.filled).toBe(0);
    expect(p.success.filled).toBe(1);
    expect(p.resources.filled).toBe(2);
    expect(p.scope.filled).toBe(1);
  });
});

describe('describeCharterChange（変更履歴に出す、変えた項目の名前）', () => {
  it.each([
    [{ background: 'x' }, '背景のまとめ'],
    [{ scopeOut: 'x', budgetNote: null }, '対象外、予算'],
    [{ sponsorStakeholderId: 'x' }, 'スポンサー'],
    [{ details: { background: { whyNow: 'x' } } }, 'なぜ今やるのか'],
    [{ details: { purpose: { goals: [{ id: 'g', goal: 'x' }] } } }, '測れる目標'],
    [{ details: { success: { criteria: [{ id: 'g', deleted: true }] } } }, '成功基準の表'],
    [{ details: { resources: { money: { gap: 'x' } } } }, '金のGAP'],
  ])('%j → %s', (body, expected) => {
    expect(describeCharterChange(JSON.stringify(body))).toBe(expected);
  });

  it('長くて途中で切れた記録でも、分かる項目名を出す', () => {
    expect(describeCharterChange('{"background":"長い文章が…[TRUNCATED]')).toBe('背景のまとめ');
  });

  it.each([null, '', '{}', '{"foo":1}', '[1]'])('分からない記録 %j は空にする', (body) => {
    expect(describeCharterChange(body)).toBe('');
  });
});
