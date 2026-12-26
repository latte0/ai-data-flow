import { describe, it, expect } from 'vitest';
import {
  edgesToAutoHandles,
  layoutToPositionPatches,
  positionInLane,
  planInsertOrder,
  mergeResyncedNodes,
  isEditableTagName,
  laneSlotFor,
  nodeFormValues,
  planNodeFormSave,
  supportsChildFlow,
} from './flow-edit-helpers';

describe('layoutToPositionPatches（整形の保存ペイロード）', () => {
  const layoutNodes = [
    { id: 'a', x: 178, y: 60, width: 156, height: 52, roleId: 'r1', order: 0 },
    // 表示フィルタで隠れたロールのノードは整形上「未割当」レーンに置かれる
    { id: 'b', x: 178, y: 180, width: 156, height: 52, roleId: '__unassigned__', order: 1 },
  ];

  it('roleId は一切送らない（非表示ロールのノードを null 上書きしない）', () => {
    const patches = layoutToPositionPatches(layoutNodes, [
      { id: 'a', positionX: 0, positionY: 0, order: 0 },
      { id: 'b', positionX: 0, positionY: 0, order: 1 },
    ]);
    expect(patches).toHaveLength(2);
    for (const p of patches) expect('roleId' in p).toBe(false);
  });

  it('中心座標を左上基準へ変換する', () => {
    const [p] = layoutToPositionPatches(layoutNodes, []);
    expect(p).toEqual({ id: 'a', positionX: 100, positionY: 34, order: 0 });
  });

  it('現在値と同じ（0.5px 未満の差）行は送らない', () => {
    const patches = layoutToPositionPatches(layoutNodes, [
      { id: 'a', positionX: 100.2, positionY: 34, order: 0 },
      { id: 'b', positionX: 0, positionY: 0, order: 1 },
    ]);
    expect(patches.map((p) => p.id)).toEqual(['b']);
  });
});

describe('positionInLane（ロール変更時にノードを対象レーン帯へ移す）', () => {
  it('horizontal: x は維持し、y をレーン帯の中央へ', () => {
    const p = positionInLane(
      { x: 300, y: 34, width: 156, height: 52 },
      { start: 110, thickness: 120 },
      'horizontal',
    );
    expect(p).toEqual({ positionX: 300, positionY: 110 + 60 - 26 });
  });

  it('vertical: y は維持し、x をレーン列の中央へ', () => {
    const p = positionInLane(
      { x: 20, y: 400, width: 156, height: 52 },
      { start: 200, thickness: 200 },
      'vertical',
    );
    expect(p).toEqual({ positionX: 200 + 100 - 78, positionY: 400 });
  });

  it('既に帯の内側に収まっているなら動かさない', () => {
    const p = positionInLane(
      { x: 300, y: 150, width: 156, height: 52 },
      { start: 110, thickness: 120 },
      'horizontal',
    );
    expect(p).toEqual({ positionX: 300, positionY: 150 });
  });
});

describe('planInsertOrder（接続線の途中にノード挿入する際の order）', () => {
  it('隣接 order(0,1) でも整数になる（後続を 1 ずつ後ろへずらす）', () => {
    const plan = planInsertOrder(
      [
        { id: 's', order: 0 },
        { id: 't', order: 1 },
        { id: 'u', order: 2 },
      ],
      's',
      't',
    );
    expect(Number.isInteger(plan.newOrder)).toBe(true);
    expect(plan.newOrder).toBe(1);
    expect(plan.shifts).toEqual([
      { id: 't', order: 2 },
      { id: 'u', order: 3 },
    ]);
  });

  it('間に空きがあればずらさない', () => {
    const plan = planInsertOrder(
      [
        { id: 's', order: 0 },
        { id: 't', order: 5 },
      ],
      's',
      't',
    );
    expect(plan.newOrder).toBe(1);
    expect(plan.shifts).toEqual([]);
  });

  it('全ノード order=0（UI で作ったフロー）でも整数・source より後ろ', () => {
    const plan = planInsertOrder(
      [
        { id: 's', order: 0 },
        { id: 't', order: 0 },
        { id: 'x' },
      ],
      's',
      't',
    );
    expect(plan.newOrder).toBe(1);
    // order 0 の他ノードは source と同値なので動かさない
    expect(plan.shifts).toEqual([]);
  });

  it('逆向きエッジ（target の order が小さい）でも整数を返す', () => {
    const plan = planInsertOrder(
      [
        { id: 's', order: 3 },
        { id: 't', order: 1 },
        { id: 'u', order: 4 },
      ],
      's',
      't',
    );
    expect(plan.newOrder).toBe(4);
    expect(plan.shifts).toEqual([{ id: 'u', order: 5 }]);
  });
});

type RfLike = { id: string; position: { x: number; y: number }; selected?: boolean; dragging?: boolean };

describe('mergeResyncedNodes（再同期で選択・ドラッグ中の位置を失わない）', () => {
  it('選択状態を引き継ぐ', () => {
    const prev: RfLike[] = [
      { id: 'a', position: { x: 0, y: 0 }, selected: true },
      { id: 'b', position: { x: 0, y: 0 } },
    ];
    const next: RfLike[] = [
      { id: 'a', position: { x: 5, y: 5 } },
      { id: 'b', position: { x: 9, y: 9 } },
    ];
    const out = mergeResyncedNodes(prev, next);
    expect(out[0].selected).toBe(true);
    expect(out[0].position).toEqual({ x: 5, y: 5 });
    expect(out[1].selected).toBeUndefined();
  });

  it('ドラッグ中のノードは位置を巻き戻さない', () => {
    const prev: RfLike[] = [{ id: 'a', position: { x: 50, y: 60 }, dragging: true, selected: true }];
    const next: RfLike[] = [{ id: 'a', position: { x: 0, y: 0 } }];
    const out = mergeResyncedNodes(prev, next);
    expect(out[0].position).toEqual({ x: 50, y: 60 });
    expect(out[0].dragging).toBe(true);
  });

  it('消えたノードの選択は持ち越さない', () => {
    const out = mergeResyncedNodes<RfLike>(
      [{ id: 'gone', position: { x: 0, y: 0 }, selected: true }],
      [{ id: 'a', position: { x: 1, y: 1 } }],
    );
    expect(out).toEqual([{ id: 'a', position: { x: 1, y: 1 } }]);
  });
});

describe('isEditableTagName', () => {
  it('INPUT / TEXTAREA / SELECT は入力中扱い', () => {
    expect(isEditableTagName('INPUT')).toBe(true);
    expect(isEditableTagName('textarea')).toBe(true);
    expect(isEditableTagName('SELECT')).toBe(true);
    expect(isEditableTagName('DIV')).toBe(false);
    expect(isEditableTagName(undefined)).toBe(false);
  });
});

describe('edgesToAutoHandles', () => {
  it('辺が固定された矢印だけを自動（null）へ戻す', () => {
    expect(
      edgesToAutoHandles([
        { id: 'fixed', sourceHandle: 'top', targetHandle: 'left' },
        { id: 'half', sourceHandle: null, targetHandle: 'left' },
        { id: 'auto', sourceHandle: null, targetHandle: null },
        { id: 'legacy' },
      ]),
    ).toEqual([
      { id: 'fixed', sourceHandle: null, targetHandle: null },
      { id: 'half', sourceHandle: null, targetHandle: null },
    ]);
  });
});

describe('planNodeFormSave（プロパティパネルは変えた項目だけ送る）', () => {
  const node = {
    label: '受注を確認',
    type: 'PROCESS',
    roleId: 'r1',
    processingTime: '10分',
    handledCount: '10件/日',
    supplement: null,
    informationLinks: [
      { informationTypeId: 'i2', direction: 'INPUT' as const, order: 1 },
      { informationTypeId: 'i1', direction: 'INPUT' as const, order: 0 },
      { informationTypeId: 'o1', direction: 'OUTPUT' as const, order: 0 },
    ],
  };
  const saved = nodeFormValues(node);

  it('ノードから入力欄の値を作る（情報種別は並び順どおり）', () => {
    expect(saved).toEqual({
      label: '受注を確認',
      type: 'PROCESS',
      roleId: 'r1',
      processingTime: '10分',
      handledCount: '10件/日',
      supplement: '',
      inputIds: ['i1', 'i2'],
      outputIds: ['o1'],
    });
  });

  it('何も変えていなければ何も送らない', () => {
    expect(planNodeFormSave({}, saved)).toEqual({ patch: null, links: null });
    expect(planNodeFormSave({ label: '受注を確認', inputIds: ['i1', 'i2'] }, saved)).toEqual({
      patch: null,
      links: null,
    });
  });

  it('変えた項目だけを送る（他の人が直した項目を古い値で戻さない）', () => {
    expect(planNodeFormSave({ supplement: '電話も可' }, saved)).toEqual({
      patch: { supplement: '電話も可' },
      links: null,
    });
  });

  it('（未割当）を選んだらロールを外す', () => {
    expect(planNodeFormSave({ roleId: '' }, saved).patch).toEqual({ roleId: null });
  });

  it('INPUT だけ変えたときも、OUTPUT はいま保存されている値を添える（全置換の API のため）', () => {
    const latest = { ...saved, outputIds: ['o1', 'o9'] };
    expect(planNodeFormSave({ inputIds: ['i2'] }, latest)).toEqual({
      patch: null,
      links: [
        { informationTypeId: 'i2', direction: 'INPUT', order: 0 },
        { informationTypeId: 'o1', direction: 'OUTPUT', order: 0 },
        { informationTypeId: 'o9', direction: 'OUTPUT', order: 1 },
      ],
    });
  });
});

describe('laneSlotFor（ロールのレーンが占める範囲）', () => {
  const lanes = [
    { roleId: 'r1', top: 0, height: 110, left: 0, width: 0 },
    { roleId: 'r2', top: 110, height: 200, left: 0, width: 0 },
  ];

  it('ロールのレーンの範囲を返す', () => {
    expect(laneSlotFor(lanes, 'r2', 'horizontal')).toEqual({ start: 110, thickness: 200 });
  });

  it('未割当レーンがまだ無ければ、最後のレーンの次に現れる場所を返す', () => {
    expect(laneSlotFor(lanes, null, 'horizontal')).toEqual({ start: 310, thickness: 120 });
  });

  it('未割当レーンがあればその範囲、知らないロールなら null', () => {
    const withUnassigned = [...lanes, { roleId: '__unassigned__', top: 310, height: 150, left: 0, width: 0 }];
    expect(laneSlotFor(withUnassigned, null, 'horizontal')).toEqual({ start: 310, thickness: 150 });
    expect(laneSlotFor(lanes, 'r9', 'horizontal')).toBeNull();
  });

  it('vertical は左右方向で見る', () => {
    const cols = [{ roleId: 'r1', top: 0, height: 0, left: 40, width: 180 }];
    expect(laneSlotFor(cols, 'r1', 'vertical')).toEqual({ start: 40, thickness: 180 });
  });
});

describe('supportsChildFlow（詳細フローを作れる種別）', () => {
  it('処理と分岐だけ', () => {
    expect(['PROCESS', 'DECISION', 'START', 'END', 'DATA_STORE'].filter(supportsChildFlow)).toEqual([
      'PROCESS',
      'DECISION',
    ]);
  });
});
