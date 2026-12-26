/**
 * 業務フローの図の控え（スナップショット）を残す・控えの時点に戻す。
 *
 * 控えは画面の「元に戻す」と同じ履歴に入る。形は画面側の serializeSnapshot
 * （frontend/src/hooks/use-flow-undo-redo.ts）に合わせている。形が違うと画面の「元に戻す」で項目が抜ける。
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';

const pick = (source, keys) => Object.fromEntries(keys.map((key) => [key, source[key]]));
/** 値が無いことも控えに残す項目（null にしておくと、戻したときに空へ戻る）。 */
const orNull = (source, keys) => Object.fromEntries(keys.map((key) => [key, source[key] ?? null]));

function toSnapshot(flow) {
  return {
    nodes: flow.nodes.map((node) => ({
      ...pick(node, ['id', 'type', 'label', 'positionX', 'positionY', 'order', 'metadata', 'description', 'restoreRefs']),
      ...orNull(node, ['width', 'height', 'roleId', 'processingTime', 'handledCount', 'supplement', 'childFlowId']),
      informationLinks: (node.informationLinks ?? []).map((link) => pick(link, ['informationTypeId', 'direction', 'order'])),
      screens: (node.screens ?? []).map((screen) => pick(screen, ['slug', 'label'])),
      links: node.links?.map((link) => pick(link, ['direction', 'targetFlowId', 'targetNodeId', 'label', 'order'])),
    })),
    edges: flow.edges.map((edge) => ({
      ...pick(edge, ['id', 'sourceNodeId', 'targetNodeId', 'label', 'condition']),
      ...orNull(edge, ['sourceHandle', 'targetHandle', 'informationTypeId', 'pathStyle', 'labelT', 'infoT']),
      apiLinks: edge.apiLinks?.map((link) => pick(link, ['apiEndpointId'])),
    })),
    laneHeights: flow.laneHeights ?? {},
  };
}

export function registerTools(server, call) {
  /** いまの図を控えに残す。JSON で送るので、値の無い項目は落ちる。 */
  const save = async (flowId, label) => {
    const data = JSON.parse(JSON.stringify(toSnapshot(await call('GET', `/business-flows/${flowId}`))));
    const snapshot = await call('POST', `/business-flows/${flowId}/snapshots`, { body: { label, data } });
    return { savedSnapshotId: snapshot.id, nodes: data.nodes.length, edges: data.edges.length };
  };

  server.tool(
    'flow_snapshot',
    '業務フローの図の控えを残す、または控えの時点に戻す。大きく直す前に SAVE しておくと安心。' +
      'RESTORE は図をまるごと置き換える（控えのあとに足した工程と矢印は消える）。戻す直前の図も自動で控えに残すので、' +
      '間違えたら戻り値の savedSnapshotId でやり直せる。控えは新しい50件まで残る。一覧は flow_info_get の kind=SNAPSHOTS。',
    {
      flowId: z.string().describe('フローID'),
      action: z.enum(['SAVE', 'RESTORE']).describe('SAVE=いまの図を控えに残す / RESTORE=控えの時点に戻す'),
      label: z.string().optional().describe('SAVE のとき: 控えの名前（例: 打合せ前）'),
      snapshotId: z.string().optional().describe('RESTORE のとき必須: 戻したい控えのID'),
    },
    wrap(async ({ flowId, action, label, snapshotId }) => {
      if (action === 'SAVE') return save(flowId, label);
      if (!snapshotId) throw new Error('RESTORE には snapshotId が必要です（flow_info_get の kind=SNAPSHOTS で調べる）');
      const snapshots = await call('GET', `/business-flows/${flowId}/snapshots`);
      const target = snapshots.find((snapshot) => snapshot.id === snapshotId);
      if (!target) throw new Error('その控えは、このフローに見つかりません');
      const { savedSnapshotId } = await save(flowId, '戻す前の図（自動）');
      const { nodes, edges } = target.data;
      const restored = await call('PUT', `/business-flows/${flowId}/restore`, { body: { nodes, edges } });
      return { restoredSnapshotId: snapshotId, savedSnapshotId, nodes: restored.nodes.length, edges: restored.edges.length };
    }),
  );
}
