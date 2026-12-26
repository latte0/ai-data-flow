import { describe, it, expect } from 'vitest';
import { serializeSnapshot, snapshotsEqual, findSnapshotIndex } from './use-flow-undo-redo';
import type { FlowData } from '@/components/flow-editor/flow-types';

const baseFlow: FlowData = {
  id: 'flow-1',
  name: 'テストフロー',
  depth: 0,
  nodes: [],
  edges: [],
  breadcrumbs: [{ id: 'flow-1', name: 'テストフロー' }],
};

describe('serializeSnapshot', () => {
  it('正規化したノード（全項目 + informationLinks）を restore body 形に変換する', () => {
    const flow: FlowData = {
      ...baseFlow,
      nodes: [
        {
          id: 'n1',
          type: 'PROCESS',
          label: '受注',
          positionX: 10,
          positionY: 20,
          order: 0,
          roleId: 'r1',
          processingTime: '5分',
          handledCount: '3件',
          supplement: 'メモ',
          metadata: { foo: 'bar' },
          childFlowId: 'child-1',
          informationLinks: [
            {
              id: 'l1',
              nodeId: 'n1',
              informationTypeId: 'it1',
              direction: 'OUTPUT',
              order: 0,
            },
          ],
          screens: [
            {
              id: 's1',
              slug: '/orders/new',
              label: '受注登録',
              order: 0,
              imageUrl: 'https://example.com/a.png',
              figmaUrl: null,
              hasScreenshot: true,
              images: [],
            },
          ],
        },
      ],
    };

    const snap = serializeSnapshot(flow);
    expect(snap.nodes).toHaveLength(1);
    expect(snap.nodes[0]).toEqual({
      id: 'n1',
      type: 'PROCESS',
      label: '受注',
      positionX: 10,
      positionY: 20,
      width: null,
      height: null,
      order: 0,
      roleId: 'r1',
      processingTime: '5分',
      handledCount: '3件',
      supplement: 'メモ',
      metadata: { foo: 'bar' },
      childFlowId: 'child-1',
      informationLinks: [
        { informationTypeId: 'it1', direction: 'OUTPUT', order: 0 },
      ],
      screens: [{ slug: '/orders/new', label: '受注登録' }],
    });
  });

  it('roleId 未設定でも role.id をフォールバックに使い、欠損は null/空配列に正規化する', () => {
    const flow: FlowData = {
      ...baseFlow,
      nodes: [
        {
          id: 'n1',
          type: 'PROCESS',
          label: 'A',
          positionX: 0,
          positionY: 0,
          role: { id: 'r-from-role', name: '担当', color: '#000' },
        },
      ],
    };
    const snap = serializeSnapshot(flow);
    expect(snap.nodes[0].roleId).toBe('r-from-role');
    expect(snap.nodes[0].processingTime).toBeNull();
    expect(snap.nodes[0].childFlowId).toBeNull();
    expect(snap.nodes[0].informationLinks).toEqual([]);
  });

  it('エッジの全項目（ハンドル/情報種別/線形/ラベル位置）を変換し、欠損を null に正規化する', () => {
    const flow: FlowData = {
      ...baseFlow,
      edges: [
        {
          id: 'e1',
          sourceNodeId: 'n1',
          targetNodeId: 'n2',
          sourceHandle: 'right',
          targetHandle: 'left',
          label: 'ラベル',
          condition: 'yes',
          informationTypeId: 'it1',
          pathStyle: 'bezier',
          labelT: 0.3,
          infoT: 0.7,
        },
        {
          id: 'e2',
          sourceNodeId: 'n2',
          targetNodeId: 'n3',
        },
      ],
    };
    const snap = serializeSnapshot(flow);
    expect(snap.edges[0]).toEqual({
      id: 'e1',
      sourceNodeId: 'n1',
      targetNodeId: 'n2',
      sourceHandle: 'right',
      targetHandle: 'left',
      label: 'ラベル',
      condition: 'yes',
      informationTypeId: 'it1',
      pathStyle: 'bezier',
      labelT: 0.3,
      infoT: 0.7,
    });
    expect(snap.edges[1]).toEqual({
      id: 'e2',
      sourceNodeId: 'n2',
      targetNodeId: 'n3',
      sourceHandle: null,
      targetHandle: null,
      label: undefined,
      condition: undefined,
      informationTypeId: null,
      pathStyle: null,
      labelT: null,
      infoT: null,
    });
  });

  it('スイムレーン幅(laneHeights)を履歴に含める（無ければ空オブジェクト）', () => {
    const withLanes: FlowData = { ...baseFlow, laneHeights: { r1: 120, r2: 200 } };
    expect(serializeSnapshot(withLanes).laneHeights).toEqual({ r1: 120, r2: 200 });
    // 未設定なら {}（undo 時に誤ってレーン幅をクリアしないよう、新スナップは必ず値を持つ）。
    expect(serializeSnapshot(baseFlow).laneHeights).toEqual({});
  });

  it('snapshotsEqual: jsonb 由来のキー順違い(laneHeights/metadata)を等価とみなす', () => {
    const a = {
      nodes: [{ id: 'n1', label: 'A', metadata: { x: 1, y: 2 } }],
      edges: [],
      laneHeights: { r1: 120, r2: 200 },
    } as any;
    // 同じ内容・キー順だけ違う（jsonb 再取得を模擬）。
    const b = {
      nodes: [{ id: 'n1', label: 'A', metadata: { y: 2, x: 1 } }],
      edges: [],
      laneHeights: { r2: 200, r1: 120 },
    } as any;
    expect(snapshotsEqual(a, b)).toBe(true);
    // 値が違えば不等価。
    const c = { ...a, laneHeights: { r1: 120, r2: 999 } } as any;
    expect(snapshotsEqual(a, c)).toBe(false);
  });

  it('同一 flowData からは安定した（等価な）スナップショットを返す', () => {
    const flow: FlowData = {
      ...baseFlow,
      nodes: [
        { id: 'n1', type: 'PROCESS', label: 'A', positionX: 1, positionY: 2, roleId: 'r1' },
      ],
      edges: [{ id: 'e1', sourceNodeId: 'n1', targetNodeId: 'n1' }],
    };
    expect(JSON.stringify(serializeSnapshot(flow))).toBe(
      JSON.stringify(serializeSnapshot(flow)),
    );
  });

  it('ノードの width/height を履歴に含める（リサイズが「変化あり」と判定される）', () => {
    const before: FlowData = {
      ...baseFlow,
      nodes: [{ id: 'n1', type: 'PROCESS', label: 'A', positionX: 1, positionY: 2 }],
    };
    const after: FlowData = {
      ...baseFlow,
      nodes: [
        { id: 'n1', type: 'PROCESS', label: 'A', positionX: 1, positionY: 2, width: 240, height: 90 },
      ],
    };
    expect(serializeSnapshot(after).nodes[0].width).toBe(240);
    expect(serializeSnapshot(after).nodes[0].height).toBe(90);
    // 未リサイズは null を明示（Undo で「未設定」へ戻せる）。
    expect(serializeSnapshot(before).nodes[0].width).toBeNull();
    expect(snapshotsEqual(serializeSnapshot(before), serializeSnapshot(after))).toBe(false);
  });

  it('snapshotsEqual: null / undefined / キー無し を同値とみなす（旧スナップとの互換）', () => {
    // width/height を持たない旧スナップ と、null を明示する新スナップ。
    const oldSnap = { nodes: [{ id: 'n1', label: 'A', roleId: null }], edges: [] } as any;
    const newSnap = {
      nodes: [{ id: 'n1', label: 'A', roleId: undefined, width: null, height: null }],
      edges: [],
    } as any;
    expect(snapshotsEqual(oldSnap, newSnap)).toBe(true);
    const resized = { nodes: [{ id: 'n1', label: 'A', width: 200 }], edges: [] } as any;
    expect(snapshotsEqual(oldSnap, resized)).toBe(false);
  });
});

describe('findSnapshotIndex（読み直した履歴の中の現在位置を探す）', () => {
  const snapOf = (label: string) => ({ nodes: [{ id: 'n1', label }], edges: [] });
  const stack = [snapOf('A'), snapOf('B'), snapOf('C'), snapOf('B')];

  it('等価なエントリのうち末尾側（新しい方）を返す', () => {
    expect(findSnapshotIndex(stack, snapOf('B'))).toBe(3);
    expect(findSnapshotIndex(stack, snapOf('A'))).toBe(0);
  });

  it('preferIndex のエントリが等価ならそれを優先する', () => {
    expect(findSnapshotIndex(stack, snapOf('B'), 1)).toBe(1);
    // preferIndex が不一致なら通常探索。
    expect(findSnapshotIndex(stack, snapOf('C'), 1)).toBe(2);
  });

  it('見つからなければ -1', () => {
    expect(findSnapshotIndex(stack, snapOf('Z'))).toBe(-1);
    expect(findSnapshotIndex([], snapOf('A'))).toBe(-1);
  });
});

describe('screens を持たない旧スナップショットとの比較', () => {
  const node = { id: 'n1', label: 'A' };
  it('紐づけが 0 件なら同じ状態とみなす（読み込み直後に余計な履歴を積まない）', () => {
    expect(
      snapshotsEqual({ nodes: [node], edges: [] }, { nodes: [{ ...node, screens: [] }], edges: [] }),
    ).toBe(true);
  });
  it('紐づけの追加は変化として検出する', () => {
    expect(
      snapshotsEqual(
        { nodes: [node], edges: [] },
        { nodes: [{ ...node, screens: [{ slug: '/a' }] }], edges: [] },
      ),
    ).toBe(false);
  });
});

describe('削除の Undo で戻す紐づけ', () => {
  const flowWith = (extra: object, edgeExtra: object = {}): FlowData => ({
    ...baseFlow,
    nodes: [{ id: 'n1', type: 'PROCESS', label: '受注', positionX: 1, positionY: 1, ...extra }],
    edges: [{ id: 'e1', sourceNodeId: 'n1', targetNodeId: 'n1', ...edgeExtra }],
  });
  const refs = {
    attachments: [{ attachmentId: 'a1', order: 0, caption: null }],
    knowledgeNodeIds: ['k1'],
    crudMappingIds: ['c1'],
    inboundLinkIds: [],
  };

  it('説明・フロー間の連携・矢印の API・外れる紐づけを含める', () => {
    const snap = serializeSnapshot(
      flowWith(
        {
          description: '電話で受ける',
          links: [
            {
              id: 'l1',
              nodeId: 'n1',
              direction: 'OUTPUT',
              targetFlowId: 'f2',
              targetFlowName: '出荷',
              targetNodeId: 't1',
              targetNodeLabel: '梱包',
              label: '受注票',
              order: 0,
            },
          ],
          restoreRefs: refs,
        },
        { apiLinks: [{ id: 'x', apiEndpointId: 'api1', method: 'GET', path: '/orders' }] },
      ),
    );
    expect(snap.nodes[0]).toMatchObject({
      description: '電話で受ける',
      links: [
        { direction: 'OUTPUT', targetFlowId: 'f2', targetNodeId: 't1', label: '受注票', order: 0 },
      ],
      restoreRefs: refs,
    });
    // 表示用の名前は restore の入力に無い項目なので含めない
    expect(snap.nodes[0].links?.[0]).not.toHaveProperty('targetFlowName');
    expect(snap.edges[0].apiLinks).toEqual([{ apiEndpointId: 'api1' }]);
  });

  it('連携や矢印の API が変わったら別の状態とみなす', () => {
    const link = { id: 'l1', nodeId: 'n1', direction: 'OUTPUT', targetFlowId: 'f2' };
    expect(snapshotsEqual(serializeSnapshot(flowWith({ links: [] })), serializeSnapshot(flowWith({ links: [link] })))).toBe(false);
  });

  it('添付などの紐づけだけの違いは同じ状態とみなす（添付を Undo の 1 手に数えない）', () => {
    expect(
      snapshotsEqual(serializeSnapshot(flowWith({})), serializeSnapshot(flowWith({ restoreRefs: refs }))),
    ).toBe(true);
  });
});
