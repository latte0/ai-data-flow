/**
 * 図の並べ替えと、図に置いた画像などの一括操作。
 *
 * 1件ずつ動かすルートもあるが、図を並べ替えるときは何十件も動くので、まとめて送る。
 */

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { wrap } from '../lib/api.mjs';
import { fillRoute } from '../lib/route.mjs';

export const POSITION_ROUTES = {
  FLOW: 'PUT /business-flows/:id/nodes/positions',
  DFD: 'PUT /dfd-diagrams/:id/positions',
  OBJECT_MAP: 'PUT /projects/:id/data-objects/positions',
  ER: 'PUT /projects/:id/er-positions',
};

const side = () => z.string().nullable().optional();

export function registerTools(server, call) {
  server.tool(
    'diagram_positions_save',
    '図の中の要素の位置をまとめて保存する。渡した要素だけが動く。業務フローをきれいに並べ直すだけなら flow_auto_layout が早い。',
    {
      kind: z
        .enum(Object.keys(POSITION_ROUTES))
        .describe('FLOW=業務フロー / DFD=DFD / OBJECT_MAP=オブジェクト関係性マップ / ER=ER図'),
      id: z.string().describe('FLOW はフローID、DFD は DFD図ID、OBJECT_MAP と ER はプロジェクトID'),
      positions: z
        .array(
          z.object({
            id: z.string().describe('要素のID（FLOW と DFD はノード、OBJECT_MAP はデータオブジェクト、ER はテーブル）'),
            positionX: z.number().describe('左からの位置'),
            positionY: z.number().describe('上からの位置'),
            roleId: z.string().nullable().optional().describe('FLOW だけ: 移した先のレーンのロールID（null で担当なし）'),
            order: z.number().optional().describe('FLOW だけ: 並び順'),
          }),
        )
        .min(1)
        .describe('動かす要素'),
      edges: z
        .array(
          z.object({
            id: z.string().describe('矢印のID'),
            sourceHandle: side().describe('出る辺（top / right / bottom / left）'),
            targetHandle: side().describe('入る辺（top / right / bottom / left）'),
          }),
        )
        .optional()
        .describe('FLOW だけ: 矢印のつなぎ目も一緒に変えるとき'),
    },
    wrap(({ kind, id, ...body }) => {
      if (kind !== 'FLOW' && (body.edges || body.positions.some((p) => 'roleId' in p || 'order' in p))) {
        throw new Error('edges・roleId・order は、kind が FLOW のときだけ使えます');
      }
      const [method, path] = fillRoute(POSITION_ROUTES[kind], { id });
      return call(method, path, { body });
    }),
  );

  server.tool(
    'diagram_elements_apply',
    '図に置いた画像などを、まとめて足す・変える・消す（全部成功か、全部取り消し）。戻り値は図にある画像の一覧。' +
      '今あるものは record_list の type=diagram_element で読む。1件の一部の項目だけ変えるなら record_update の方がよい' +
      '（ここでは、書かなかった項目は初期値に戻る）。消せるのは画像だけで、元に戻せない。',
    {
      projectId: z.string().describe('プロジェクトID'),
      diagramKind: z.enum(['FLOW', 'DFD', 'OBJECT_MAP']).describe('図の種類'),
      diagramId: z.string().describe('フローID / DFD図ID。OBJECT_MAP はプロジェクトID'),
      elements: z
        .array(
          z.object({
            id: z.string().optional().describe('要素のID。今あるものを変えるときに書く。省くと新しく足す'),
            type: z.enum(['IMAGE', 'ICON', 'TEXT', 'SHAPE', 'ARROW']).optional().describe('種類（既定 IMAGE）'),
            positionX: z.number().optional().describe('左からの位置'),
            positionY: z.number().optional().describe('上からの位置'),
            width: z.number().nullable().optional().describe('幅'),
            height: z.number().nullable().optional().describe('高さ'),
            z: z.number().optional().describe('重なりの順（大きいほど手前）'),
            rotation: z.number().optional().describe('回転（度）'),
            attachmentId: z.string().nullable().optional().describe('画像の添付ID（file_upload の戻り値の id）'),
            text: z.string().optional().describe('文字'),
            color: z.string().nullable().optional().describe('色'),
          }),
        )
        .optional()
        .describe('足す・変える要素'),
      deleteIds: z.array(z.string()).optional().describe('消す画像のID'),
      replaceImages: z
        .boolean()
        .optional()
        .describe('true にすると、elements に無い画像をすべて消す（まるごと置き換え。元に戻せない）'),
    },
    wrap(({ projectId, elements, deleteIds, replaceImages, ...diagram }) => {
      const filled = elements?.map((element) => ({ ...element, id: element.id ?? randomUUID() }));
      if (replaceImages) {
        if (!filled || deleteIds) throw new Error('replaceImages のときは、残す画像を elements に書き、deleteIds は使わないでください');
        return call('PUT', `/projects/${projectId}/diagram-elements/restore`, { body: { ...diagram, elements: filled } });
      }
      const ops = [
        ...(deleteIds?.length ? [{ type: 'delete', ids: deleteIds }] : []),
        ...(filled?.length ? [{ type: 'upsert', elements: filled }] : []),
      ];
      if (ops.length === 0) throw new Error('elements か deleteIds のどちらかを渡してください');
      return call('POST', `/projects/${projectId}/diagram-elements/ops`, { body: { ...diagram, ops } });
    }),
  );
}
