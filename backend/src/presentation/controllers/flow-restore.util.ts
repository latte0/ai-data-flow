/**
 * Undo/Redo の restore で、スナップショットのノードが指す roleId を「今も存在するロール」に
 * 限定するための解決関数を作る。存在しない（削除済み・他プロジェクト）roleId は null（未割当）。
 */
export function liveRoleIdResolver(
  liveRoleIds: Iterable<string>,
): (roleId: string | null | undefined) => string | null {
  const live = new Set(liveRoleIds);
  return (roleId) => (roleId && live.has(roleId) ? roleId : null);
}

type LinkDirection = 'INPUT' | 'OUTPUT';

/**
 * ノードを削除すると一緒に消える／外れるが、ノード自身の項目ではない紐づけ。
 * Undo で同じ ID のノードを作り直すときだけ付け直す（残っているノードの紐づけには触らない）。
 */
export interface NodeRestoreRefs {
  attachments?: Array<{ attachmentId: string; order?: number; caption?: string | null }>;
  knowledgeNodeIds?: string[];
  crudMappingIds?: string[];
  /** 他のノードからこのノードを指していた、フロー間の連携。 */
  inboundLinkIds?: string[];
}

export interface RestoreNodeRefs {
  id: string;
  roleId?: string | null;
  childFlowId?: string | null;
  informationLinks?: Array<{ informationTypeId: string; direction: LinkDirection; order?: number }>;
  links?: Array<{
    direction: LinkDirection;
    targetFlowId: string;
    targetNodeId?: string | null;
    label?: string | null;
    order?: number;
  }>;
  restoreRefs?: NodeRestoreRefs;
}

export interface RestoreEdgeRefs {
  sourceNodeId: string;
  targetNodeId: string;
  informationTypeId?: string | null;
  apiLinks?: Array<{ apiEndpointId: string }>;
}

/** 復元データが指す ID を、存在確認のため種類ごとに集める。 */
export function collectRestoreRefIds(nodes: RestoreNodeRefs[], edges: RestoreEdgeRefs[]) {
  const uniq = (ids: Array<string | null | undefined>) => [
    ...new Set(ids.filter((id): id is string => !!id)),
  ];
  const links = nodes.flatMap((n) => n.links ?? []);
  return {
    roles: uniq(nodes.map((n) => n.roleId)),
    informationTypes: uniq([
      ...nodes.flatMap((n) => (n.informationLinks ?? []).map((l) => l.informationTypeId)),
      ...edges.map((e) => e.informationTypeId),
    ]),
    flows: uniq(links.map((l) => l.targetFlowId)),
    childFlows: uniq(nodes.map((n) => n.childFlowId)),
    targetNodes: uniq(links.map((l) => l.targetNodeId)),
    apiEndpoints: uniq(edges.flatMap((e) => (e.apiLinks ?? []).map((l) => l.apiEndpointId))),
    attachments: uniq(
      nodes.flatMap((n) => (n.restoreRefs?.attachments ?? []).map((a) => a.attachmentId)),
    ),
    knowledgeNodes: uniq(nodes.flatMap((n) => n.restoreRefs?.knowledgeNodeIds ?? [])),
  };
}

/** このプロジェクトに今も存在する参照先。 */
export interface RestoreLiveRefs {
  roles: Set<string>;
  informationTypes: Set<string>;
  /** 連携先・詳細フローとして存在するフロー。 */
  flows: Set<string>;
  /** 別のフローのノードがすでに詳細フローとして持っているフロー（child_flow_id は一意）。 */
  childFlowsTaken: Set<string>;
  /** 連携先ノード ID → 所属フロー ID。 */
  targetNodes: Map<string, string>;
  apiEndpoints: Set<string>;
  attachments: Set<string>;
  knowledgeNodes: Set<string>;
}

/**
 * スナップショット取得後に消えた（または他プロジェクトの）参照を落とす。1 つでも残っていると
 * FK・一意制約の違反で復元全体が失敗し、Undo が効かなくなるため。
 * 項目そのものが無い（旧スナップショット）ときは undefined のまま＝現在の値を残す。
 */
export function pruneRestoreRefs<N extends RestoreNodeRefs, E extends RestoreEdgeRefs>(
  nodes: N[],
  edges: E[],
  live: RestoreLiveRefs,
): { nodes: N[]; edges: E[] } {
  const resolveRoleId = liveRoleIdResolver(live.roles);
  const nodeIds = new Set(nodes.map((n) => n.id));
  const usedChildFlows = new Set<string>();

  return {
    nodes: nodes.map((n) => {
      const childFlowId = n.childFlowId;
      const keepChild =
        !!childFlowId &&
        live.flows.has(childFlowId) &&
        !live.childFlowsTaken.has(childFlowId) &&
        !usedChildFlows.has(childFlowId);
      if (keepChild) usedChildFlows.add(childFlowId);
      return {
        ...n,
        roleId: resolveRoleId(n.roleId),
        childFlowId: keepChild ? childFlowId : null,
        informationLinks: n.informationLinks?.filter((l) =>
          live.informationTypes.has(l.informationTypeId),
        ),
        links: n.links
          ?.filter((l) => live.flows.has(l.targetFlowId))
          .map((l) =>
            l.targetNodeId && live.targetNodes.get(l.targetNodeId) !== l.targetFlowId
              ? { ...l, targetNodeId: null }
              : l,
          ),
        restoreRefs: n.restoreRefs && {
          ...n.restoreRefs,
          attachments: n.restoreRefs.attachments?.filter((a) => live.attachments.has(a.attachmentId)),
          knowledgeNodeIds: n.restoreRefs.knowledgeNodeIds?.filter((id) =>
            live.knowledgeNodes.has(id),
          ),
        },
      };
    }),
    edges: edges
      .filter((e) => nodeIds.has(e.sourceNodeId) && nodeIds.has(e.targetNodeId))
      .map((e) => ({
        ...e,
        informationTypeId:
          e.informationTypeId && live.informationTypes.has(e.informationTypeId)
            ? e.informationTypeId
            : null,
        apiLinks:
          e.apiLinks &&
          [...new Set(e.apiLinks.map((l) => l.apiEndpointId))]
            .filter((id) => live.apiEndpoints.has(id))
            .map((apiEndpointId) => ({ apiEndpointId })),
      })),
  };
}
