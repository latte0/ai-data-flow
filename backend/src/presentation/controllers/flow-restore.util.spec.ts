import {
  collectRestoreRefIds,
  liveRoleIdResolver,
  pruneRestoreRefs,
  type RestoreEdgeRefs,
  type RestoreLiveRefs,
  type RestoreNodeRefs,
} from './flow-restore.util';

describe('liveRoleIdResolver (restore 時のロール参照の解決)', () => {
  const resolve = liveRoleIdResolver(['r1', 'r2']);

  it('存在するロールはそのまま返す', () => {
    expect(resolve('r1')).toBe('r1');
    expect(resolve('r2')).toBe('r2');
  });

  it('削除済み（存在しない）ロールは null（未割当）にする', () => {
    expect(resolve('deleted-role')).toBeNull();
  });

  it('null / undefined / 空文字は null', () => {
    expect(resolve(null)).toBeNull();
    expect(resolve(undefined)).toBeNull();
    expect(resolve('')).toBeNull();
  });
});

describe('pruneRestoreRefs (復元先に無い参照を落とす)', () => {
  const live: RestoreLiveRefs = {
    roles: new Set(['r1']),
    informationTypes: new Set(['i1']),
    flows: new Set(['f2', 'child']),
    childFlowsTaken: new Set(),
    targetNodes: new Map([['t1', 'f2']]),
    apiEndpoints: new Set(['api1']),
    attachments: new Set(['a1']),
    knowledgeNodes: new Set(['k1']),
  };
  const node = (extra: Partial<RestoreNodeRefs> = {}): RestoreNodeRefs => ({ id: 'n1', ...extra });

  it('消えたロール・情報種別・詳細フローへの参照を外し、残りは復元する', () => {
    const { nodes } = pruneRestoreRefs(
      [
        node({
          roleId: 'gone',
          childFlowId: 'gone',
          informationLinks: [
            { informationTypeId: 'i1', direction: 'INPUT' as const },
            { informationTypeId: 'gone', direction: 'OUTPUT' as const },
          ],
        }),
      ],
      [],
      live,
    );
    expect(nodes[0].roleId).toBeNull();
    expect(nodes[0].childFlowId).toBeNull();
    expect(nodes[0].informationLinks).toEqual([{ informationTypeId: 'i1', direction: 'INPUT' }]);
  });

  it('別のノードがすでに持っている詳細フローは付け直さない（1 フローにつき 1 ノード）', () => {
    const taken = { ...live, childFlowsTaken: new Set(['child']) };
    expect(pruneRestoreRefs([node({ childFlowId: 'child' })], [], live).nodes[0].childFlowId).toBe('child');
    expect(pruneRestoreRefs([node({ childFlowId: 'child' })], [], taken).nodes[0].childFlowId).toBeNull();
  });

  it('他フローとの連携: 相手のフローが無ければ落とし、相手のノードだけ無ければフローへの連携として残す', () => {
    const link = { direction: 'OUTPUT' as const, targetFlowId: 'f2' };
    const { nodes } = pruneRestoreRefs(
      [
        node({
          links: [
            { ...link, targetNodeId: 't1', label: '受注票' },
            { ...link, targetNodeId: 'gone' },
            { ...link, targetFlowId: 'gone' },
          ],
        }),
      ],
      [],
      live,
    );
    expect(nodes[0].links).toEqual([
      { ...link, targetNodeId: 't1', label: '受注票' },
      { ...link, targetNodeId: null },
    ]);
  });

  it('スナップショットに無い項目（旧データ）は undefined のまま＝現在の値を残す', () => {
    const { nodes, edges } = pruneRestoreRefs(
      [node()],
      [{ sourceNodeId: 'n1', targetNodeId: 'n1' } as RestoreEdgeRefs],
      live,
    );
    expect(nodes[0].links).toBeUndefined();
    expect(nodes[0].informationLinks).toBeUndefined();
    expect(edges[0].apiLinks).toBeUndefined();
  });

  it('矢印: 消えた情報種別と API を外し、両端がスナップショットに無い矢印は復元しない', () => {
    const { edges } = pruneRestoreRefs(
      [node(), node({ id: 'n2' })],
      [
        {
          sourceNodeId: 'n1',
          targetNodeId: 'n2',
          informationTypeId: 'gone',
          apiLinks: [{ apiEndpointId: 'api1' }, { apiEndpointId: 'gone' }, { apiEndpointId: 'api1' }],
        },
        { sourceNodeId: 'n1', targetNodeId: 'other-flow-node' },
      ],
      live,
    );
    expect(edges).toHaveLength(1);
    expect(edges[0].informationTypeId).toBeNull();
    expect(edges[0].apiLinks).toEqual([{ apiEndpointId: 'api1' }]);
  });

  it('削除で外れた紐づけ（添付・ナレッジ）も、残っているものだけにする', () => {
    const { nodes } = pruneRestoreRefs(
      [
        node({
          restoreRefs: {
            attachments: [{ attachmentId: 'a1', order: 0 }, { attachmentId: 'gone', order: 1 }],
            knowledgeNodeIds: ['k1', 'gone'],
            crudMappingIds: ['c1'],
            inboundLinkIds: ['l1'],
          },
        }),
      ],
      [],
      live,
    );
    expect(nodes[0].restoreRefs).toEqual({
      attachments: [{ attachmentId: 'a1', order: 0 }],
      knowledgeNodeIds: ['k1'],
      crudMappingIds: ['c1'],
      inboundLinkIds: ['l1'],
    });
  });
});

describe('collectRestoreRefIds (存在確認する ID を集める)', () => {
  it('重複と空を除いて種類ごとに集める', () => {
    const ids = collectRestoreRefIds(
      [
        { id: 'n1', roleId: 'r1', childFlowId: 'c1', informationLinks: [{ informationTypeId: 'i1', direction: 'INPUT' }] },
        { id: 'n2', roleId: 'r1', links: [{ direction: 'INPUT', targetFlowId: 'f2', targetNodeId: 't1' }] },
      ],
      [{ sourceNodeId: 'n1', targetNodeId: 'n2', informationTypeId: 'i1', apiLinks: [{ apiEndpointId: 'api1' }] }],
    );
    expect(ids).toEqual({
      roles: ['r1'],
      informationTypes: ['i1'],
      flows: ['f2'],
      childFlows: ['c1'],
      targetNodes: ['t1'],
      apiEndpoints: ['api1'],
      attachments: [],
      knowledgeNodes: [],
    });
  });
});
