import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { normalizeNodeScreens } from './screen-slug';

export const FLOW_NODE_TYPES = [
  'START',
  'END',
  'PROCESS',
  'DECISION',
  'SYSTEM_INTEGRATION',
  'MANUAL_OPERATION',
  'DATA_STORE',
] as const;
export type FlowNodeTypeName = (typeof FLOW_NODE_TYPES)[number];

export const FLOW_ROLE_TYPES = ['HUMAN', 'SYSTEM', 'OTHER'] as const;
export type FlowRoleTypeName = (typeof FLOW_ROLE_TYPES)[number];

const DEFAULT_ROLE_COLOR = '#94a3b8';

export interface FlowGraphNodeInput {
  /** リクエスト内での参照名（矢印の from / to で使う）。 */
  key: string;
  label: string;
  type?: string;
  roleId?: string | null;
  /** ロール名での指定。プロジェクトに無ければ作る。 */
  roleName?: string | null;
  description?: string | null;
  processingTime?: string | null;
  handledCount?: string | null;
  supplement?: string | null;
  screens?: Array<{ slug: string; label?: string | null }>;
}

export interface FlowGraphEdgeInput {
  /** key、または既存ノードの ID。矢印は from → to の向き。 */
  from: string;
  to: string;
  label?: string | null;
  condition?: string | null;
  informationTypeId?: string | null;
}

export interface FlowGraphInput {
  roles?: Array<{ name: string; type?: string }>;
  nodes: FlowGraphNodeInput[];
  edges: FlowGraphEdgeInput[];
}

export interface FlowGraphContext {
  existingNodeIds: ReadonlySet<string>;
  roleIds: ReadonlySet<string>;
  informationTypeIds: ReadonlySet<string>;
}

/**
 * 書き込む前に参照をすべて検査し、問題を一覧で返す（空なら OK）。
 * 1 件ずつ失敗させると、AI が直しては送るを繰り返すことになるためまとめて返す。
 */
export function validateFlowGraph(input: FlowGraphInput, ctx: FlowGraphContext): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  input.nodes.forEach((n, i) => {
    if (!n.key.trim()) problems.push(`nodes[${i}]: key が空です`);
    if (!n.label.trim()) problems.push(`nodes[${i}] (${n.key}): label が空です`);
    if (keys.has(n.key)) problems.push(`nodes[${i}]: key "${n.key}" が重複しています`);
    keys.add(n.key);
    if (n.roleId && !ctx.roleIds.has(n.roleId)) {
      problems.push(`nodes[${i}] (${n.key}): roleId "${n.roleId}" はこのプロジェクトにありません`);
    }
  });
  const known = (ref: string) => keys.has(ref) || ctx.existingNodeIds.has(ref);
  input.edges.forEach((e, i) => {
    if (!known(e.from)) problems.push(`edges[${i}]: from "${e.from}" に対応するノードがありません`);
    if (!known(e.to)) problems.push(`edges[${i}]: to "${e.to}" に対応するノードがありません`);
    if (e.from === e.to) problems.push(`edges[${i}]: from と to が同じ "${e.from}" です`);
    if (e.informationTypeId && !ctx.informationTypeIds.has(e.informationTypeId)) {
      problems.push(`edges[${i}]: informationTypeId "${e.informationTypeId}" はこのプロジェクトにありません`);
    }
  });
  return problems;
}

type GraphPrisma = Pick<
  PrismaClient,
  '$transaction' | 'role' | 'flowNode' | 'flowEdge' | 'flowNodeScreen' | 'informationType'
>;

/** 検査に必要な、フローとプロジェクトの既存 ID を集める。 */
export async function loadFlowGraphContext(
  prisma: GraphPrisma,
  flow: { id: string; projectId: string },
): Promise<FlowGraphContext> {
  const [nodes, roles, types] = await Promise.all([
    prisma.flowNode.findMany({ where: { flowId: flow.id }, select: { id: true } }),
    prisma.role.findMany({ where: { projectId: flow.projectId }, select: { id: true } }),
    prisma.informationType.findMany({ where: { projectId: flow.projectId }, select: { id: true } }),
  ]);
  return {
    existingNodeIds: new Set(nodes.map((n) => n.id)),
    roleIds: new Set(roles.map((r) => r.id)),
    informationTypeIds: new Set(types.map((t) => t.id)),
  };
}

/**
 * ロール・ノード・矢印をまとめて作る（検査済みの入力を渡すこと）。
 *
 * 位置は (0,0)＝未配置、矢印の接続辺は null＝自動のまま保存する。座標はエディタが
 * 「ロール × 前後関係」から決めるので、呼び出し側がレーンの Y 座標を推測する必要がない。
 */
export async function persistFlowGraph(
  prisma: GraphPrisma,
  flow: { id: string; projectId: string },
  input: FlowGraphInput,
): Promise<{ nodeIds: Record<string, string>; createdRoles: string[] }> {
  return prisma.$transaction(async (tx) => {
    // --- ロール: 名前で引き当て、無ければ登場順に末尾へ追加する ---
    const roles = await tx.role.findMany({
      where: { projectId: flow.projectId },
      select: { id: true, name: true, order: true },
    });
    const roleIdByName = new Map(roles.map((r) => [r.name, r.id]));
    let roleOrder = roles.reduce((max, r) => Math.max(max, r.order), -1);
    const typeByName = new Map((input.roles ?? []).map((r) => [r.name.trim(), r.type]));
    const wanted = [
      ...(input.roles ?? []).map((r) => r.name.trim()),
      ...input.nodes.filter((n) => !n.roleId).map((n) => n.roleName?.trim() ?? ''),
    ].filter(Boolean);
    const newRoles: Array<{ id: string; name: string; type: FlowRoleTypeName; order: number }> = [];
    for (const name of wanted) {
      if (roleIdByName.has(name)) continue;
      const type = typeByName.get(name);
      const role = {
        id: randomUUID(),
        name,
        type: (FLOW_ROLE_TYPES as readonly string[]).includes(type ?? '')
          ? (type as FlowRoleTypeName)
          : ('HUMAN' as const),
        order: ++roleOrder,
      };
      roleIdByName.set(name, role.id);
      newRoles.push(role);
    }
    if (newRoles.length > 0) {
      await tx.role.createMany({
        data: newRoles.map((r) => ({ ...r, projectId: flow.projectId, color: DEFAULT_ROLE_COLOR })),
      });
    }

    // --- ノード ---
    const last = await tx.flowNode.aggregate({ where: { flowId: flow.id }, _max: { order: true } });
    const baseOrder = (last._max.order ?? -1) + 1;
    // 一覧は createdAt 昇順で返るため、同時刻にならないよう 1ms ずつずらして入力順を保つ。
    const now = Date.now();
    const nodeIds: Record<string, string> = {};
    for (const n of input.nodes) nodeIds[n.key] = randomUUID();
    await tx.flowNode.createMany({
      data: input.nodes.map((n, i) => ({
        id: nodeIds[n.key],
        flowId: flow.id,
        type: (FLOW_NODE_TYPES as readonly string[]).includes(n.type ?? '')
          ? (n.type as FlowNodeTypeName)
          : ('PROCESS' as const),
        label: n.label.trim(),
        description: n.description ?? null,
        positionX: 0,
        positionY: 0,
        order: baseOrder + i,
        roleId: n.roleId || (n.roleName ? (roleIdByName.get(n.roleName.trim()) ?? null) : null),
        processingTime: n.processingTime ?? null,
        handledCount: n.handledCount ?? null,
        supplement: n.supplement ?? null,
        createdAt: new Date(now + i),
      })),
    });
    const screens = input.nodes.flatMap((n) =>
      normalizeNodeScreens(n.screens ?? []).map((s) => ({ ...s, nodeId: nodeIds[n.key] })),
    );
    if (screens.length > 0) await tx.flowNodeScreen.createMany({ data: screens });

    // --- 矢印（from → to がそのまま source → target） ---
    const resolve = (ref: string) => nodeIds[ref] ?? ref;
    if (input.edges.length > 0) {
      await tx.flowEdge.createMany({
        data: input.edges.map((e, i) => ({
          id: randomUUID(),
          flowId: flow.id,
          sourceNodeId: resolve(e.from),
          targetNodeId: resolve(e.to),
          label: e.label ?? null,
          condition: e.condition ?? null,
          informationTypeId: e.informationTypeId ?? null,
          createdAt: new Date(now + i),
        })),
      });
    }
    return { nodeIds, createdRoles: newRoles.map((r) => r.name) };
  });
}
