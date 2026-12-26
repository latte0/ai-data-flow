'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Boxes, ChevronRight, GitBranch, Loader2, Network, Table2, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ShareLinkDialog } from '@/components/share/ShareLinkDialog';
import { HowToPanel } from '@/components/ui/how-to-panel';
import { ManualButton } from '@/components/ui/manual-dialog';
import { useToast } from '@/components/ui/use-toast';
import { DfdCanvas } from '@/components/dfd/DfdCanvas';
import { DataFlowTable } from '@/components/dfd/DataFlowTable';
import { InformationTypeRegistry } from '@/components/dfd/InformationTypeRegistry';
import {
  dfdApi,
  type DfdDiagram,
  type DfdNode as DfdNodeModel,
  type DfdFlow as DfdFlowModel,
  type DfdNodeKind,
  type DfdAnnotation,
  type DfdAnnotationKind,
  type InformationType,
} from '@/lib/dfd';
import { dataObjectApi, type DataObjectDto } from '@/lib/data-objects';
import { useReadOnly } from '@/components/read-only-context';
import { EditGate } from '@/components/edit-gate';
import { ExportImportButton } from '@/components/io/ExportImportButton';
import { entityJsonIo, type EntityBundle } from '@/lib/io';

/**
 * DFD。?flow= が無ければ第1レベル（プロジェクト全体）、あればその業務フローの第2レベル。
 * - 第1レベル: FUNCTION ノード = 業務フロー群、データフロー = フロー間連携(FlowNodeLink)。
 *   FUNCTION ノードを開くと、同じ画面の第2レベル（?flow=refFlowId）へドリルダウンする。
 * - 第2レベル: FUNCTION ノード = その業務フローのノード。
 */
export default function ProjectDfdPage() {
  const projectId = useParams().projectId as string;
  const flowId = useSearchParams().get('flow');
  // 図が変わったら状態（図・付箋・表示位置）を作り直す
  return <DfdView key={flowId ?? 'project'} projectId={projectId} flowId={flowId} />;
}

function DfdView({ projectId, flowId }: { projectId: string; flowId: string | null }) {
  const router = useRouter();
  const levelLabel = flowId ? 'DFD（第2レベル）' : 'DFD（第1レベル）';
  const { toast } = useToast();
  const { canEdit } = useReadOnly();
  // 閲覧専用時に編集系コールバックを無効化（DfdCanvas は全て ?. 呼び）。
  const ro = <T,>(fn: T): T | undefined => (canEdit ? fn : undefined);

  const [diagram, setDiagram] = useState<DfdDiagram | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'diagram' | 'table'>('diagram');
  const [informationTypes, setInformationTypes] = useState<InformationType[]>([]);
  // オブジェクト（共通マスタ）一覧。DATA_STORE ノードの紐づけセレクタ・バッジに使う。
  const [dataObjects, setDataObjects] = useState<DataObjectDto[]>([]);
  // 注釈（付箋・メモ）。diagram.nodes/flows とは別系統（再生成の影響を受けない）。
  const [annotations, setAnnotations] = useState<DfdAnnotation[]>([]);
  // 未統合データストア → オブジェクト統合（import-from-dfd）の実行中フラグ。
  const [integrating, setIntegrating] = useState(false);

  const fetchDiagram = useCallback(
    () => (flowId ? dfdApi.getByFlow(flowId) : dfdApi.getByProject(projectId)),
    [flowId, projectId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDiagram(await fetchDiagram());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [fetchDiagram]);

  // オブジェクト（共通マスタ）を取得（失敗してもDFD表示は継続）
  const loadDataObjects = useCallback(async () => {
    try {
      const graph = await dataObjectApi.getGraph(projectId);
      setDataObjects(graph.objects);
    } catch (err) {
      console.error('Failed to fetch data objects:', err);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
    void loadDataObjects();
  }, [load, loadDataObjects]);

  // 注釈（付箋・メモ）一覧を取得（GET /dfd-diagrams/:diagramId/annotations）。
  // 取得失敗はDFD描画の致命ではない（付箋が出ないだけ）。
  const fetchAnnotations = useCallback(async (diagramId: string) => {
    try {
      const list = await dfdApi.listAnnotations(diagramId);
      setAnnotations(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Failed to fetch annotations:', err);
    }
  }, []);

  // 保存に失敗したとき、画面を閉じずにサーバの状態へ戻す（失敗の通知は DfdCanvas が行う）
  const resync = useCallback(async () => {
    try {
      setDiagram(await fetchDiagram());
    } catch {
      /* 再取得も失敗したら現状維持 */
    }
  }, [fetchDiagram]);

  const diagramId = diagram?.id ?? null;
  useEffect(() => {
    if (diagramId) void fetchAnnotations(diagramId);
  }, [diagramId, fetchAnnotations]);

  // ===========================================
  // 注釈（付箋・メモ）の追加・更新・削除
  // 成功後は annotations 状態を楽観更新（位置/本文の小刻みな更新で再取得を避けちらつきを防ぐ）。
  // ===========================================
  const handleAddAnnotation = useCallback(
    async (kind: DfdAnnotationKind, init: { positionX: number; positionY: number }) => {
      if (!diagramId) return;
      const created = await dfdApi.addAnnotation(diagramId, {
        kind,
        text: '',
        positionX: init.positionX,
        positionY: init.positionY,
      });
      setAnnotations((prev) => [...prev, created]);
    },
    [diagramId],
  );

  const handleUpdateAnnotation = useCallback(
    async (id: string, patch: Partial<Omit<DfdAnnotation, 'id'>>) => {
      if (!diagramId) return;
      // 楽観更新（ドラッグ移動・本文編集が即座に反映され、再取得のちらつきを避ける）
      setAnnotations((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      try {
        await dfdApi.updateAnnotation(id, patch);
      } catch (err) {
        // 失敗時はサーバ状態へ戻す
        void fetchAnnotations(diagramId);
        throw err;
      }
    },
    [diagramId, fetchAnnotations],
  );

  const handleDeleteAnnotation = useCallback(
    async (id: string) => {
      if (!diagramId) return;
      // 楽観更新（削除を即座に反映）
      setAnnotations((prev) => prev.filter((a) => a.id !== id));
      try {
        await dfdApi.deleteAnnotation(id);
      } catch (err) {
        void fetchAnnotations(diagramId);
        throw err;
      }
    },
    [diagramId, fetchAnnotations],
  );

  // 未統合データストア → オブジェクト統合（既存の import-from-dfd API。冪等）。
  // 成功したら件数をトーストで知らせ、DFD（unlinkedDataStoreCount）とオブジェクト一覧を再取得する。
  const handleIntegrateDataStores = useCallback(async () => {
    setIntegrating(true);
    try {
      const result = await dataObjectApi.importFromDfd(projectId);
      toast({
        title: 'データストアをオブジェクトに統合しました',
        description: `新規作成 ${result.created}件 / DFDノード紐づけ ${result.linked}件`,
      });
      await load();
      await loadDataObjects();
    } catch (err) {
      toast({
        variant: 'destructive',
        title: err instanceof Error ? err.message : 'オブジェクトへの統合に失敗しました',
      });
    } finally {
      setIntegrating(false);
    }
  }, [projectId, toast, load, loadDataObjects]);

  const handleRegenerate = useCallback(async () => {
    setBusy(true);
    try {
      setDiagram(await (flowId ? dfdApi.generateByFlow(flowId) : dfdApi.generateByProject(projectId)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setBusy(false);
    }
  }, [flowId, projectId]);

  const handleAddNode = useCallback(
    async (body: Partial<DfdNodeModel> & { kind: DfdNodeKind; label: string }) => {
      if (!diagram) return;
      await dfdApi.addNode(diagram.id, body);
      await load();
      // DATA_STORE は backend が同名オブジェクトを get-or-create して自動リンクするため、
      // オブジェクト一覧も再取得してバッジ・セレクタへ即反映する。
      if (body.kind === 'DATA_STORE') await loadDataObjects();
    },
    [diagram, load, loadDataObjects],
  );

  const handleUpdateNode = useCallback(
    async (id: string, patch: Partial<DfdNodeModel>) => {
      await dfdApi.updateNode(id, patch);
      await load();
      // label 変更はリンク済みオブジェクトの rename（衝突時はリンク付け替え）になるため、
      // オブジェクト一覧も再取得して名前のズレを防ぐ。
      if (patch.label !== undefined || patch.dataObjectId !== undefined) await loadDataObjects();
    },
    [load, loadDataObjects],
  );

  const handleDeleteNode = useCallback(
    async (id: string) => {
      await dfdApi.deleteNode(id);
      await load();
    },
    [load],
  );

  // データフロー追加（矢印を引く）。**楽観更新**で、サーバが返した実体（実IDの flow）を
  // ローカル diagram.flows に追記し、ブロッキングな再取得（load）はしない＝矢印作成のたびに
  // リロード/ちらつきしないようにする。失敗時のみ再取得で再同期する。
  const handleAddFlow = useCallback(
    async (body: {
      sourceNodeId: string;
      targetNodeId: string;
      dataItem: string;
      sourceHandle?: string | null;
      targetHandle?: string | null;
    }) => {
      if (!diagram) return;
      try {
        const created = await dfdApi.addFlow(diagram.id, body);
        setDiagram((prev) => (prev ? { ...prev, flows: [...prev.flows, created] } : prev));
      } catch (err) {
        await resync(); // 失敗時のみ再取得で再同期
        throw err;
      }
    },
    [diagram, resync],
  );

  // データフロー更新（ラベル・情報種別・線形状・位置）。**楽観更新**で、サーバが返した
  // 更新後の flow をローカル diagram.flows にマージし、ブロッキングな再取得（load）はしない。
  // フロー更新はノード編集と違い他エンティティ（オブジェクト等）への波及がないため loadDataObjects も不要。
  // 失敗時のみ再取得で再同期する。
  // フローごとの更新リクエスト世代（連打/連続変更で「最後に解決した応答が勝つ」のを防ぐ）。
  const updateFlowGenRef = useRef<Map<string, number>>(new Map());
  const handleUpdateFlow = useCallback(
    async (id: string, patch: Partial<DfdFlowModel>) => {
      const gen = (updateFlowGenRef.current.get(id) ?? 0) + 1;
      updateFlowGenRef.current.set(id, gen);
      // 楽観更新: 先にローカルへ patch を反映（線/pathStyle 変更がサーバ往復を待たず即座に画面へ出る）。
      setDiagram((prev) =>
        prev
          ? { ...prev, flows: prev.flows.map((f) => (f.id === id ? { ...f, ...patch } : f)) }
          : prev,
      );
      try {
        const updated = await dfdApi.updateFlow(id, patch);
        // 自分が最新リクエストのときだけサーバ確定値を反映（古い応答で最新編集を巻き戻さない）。
        if (updateFlowGenRef.current.get(id) !== gen) return;
        setDiagram((prev) =>
          prev ? { ...prev, flows: prev.flows.map((f) => (f.id === id ? updated : f)) } : prev,
        );
      } catch (err) {
        if (updateFlowGenRef.current.get(id) === gen) await resync();
        throw err;
      }
    },
    [resync],
  );

  // データフロー再ルーティング（端点ドラッグで source/target ノード・接続側を付け替え）
  // PATCH /api/dfd-flows/:id で更新。**楽観更新**でローカル diagram.flows を即書き換え、
  // 再取得（load）はしない＝矢印付け替えのたびにリロード/ちらつきしないようにする。
  // 失敗時のみ再取得で巻き戻す。
  const handleReconnectFlow = useCallback(
    async (
      dataFlowId: string,
      next: {
        sourceNodeId: string;
        targetNodeId: string;
        sourceHandle?: string | null;
        targetHandle?: string | null;
      },
    ) => {
      setDiagram((prev) =>
        prev
          ? {
              ...prev,
              flows: prev.flows.map((f) =>
                f.id === dataFlowId
                  ? {
                      ...f,
                      sourceNodeId: next.sourceNodeId,
                      targetNodeId: next.targetNodeId,
                      sourceHandle: next.sourceHandle ?? null,
                      targetHandle: next.targetHandle ?? null,
                    }
                  : f,
              ),
            }
          : prev,
      );
      try {
        await dfdApi.updateFlow(dataFlowId, {
          sourceNodeId: next.sourceNodeId,
          targetNodeId: next.targetNodeId,
          sourceHandle: next.sourceHandle ?? null,
          targetHandle: next.targetHandle ?? null,
        });
      } catch (err) {
        await resync(); // 失敗時のみ再取得で巻き戻し
        throw err;
      }
    },
    [resync],
  );

  const handleDeleteFlow = useCallback(
    async (id: string) => {
      await dfdApi.deleteFlow(id);
      await load();
    },
    [load],
  );

  const handleSavePositions = useCallback(
    async (positions: { id: string; positionX: number; positionY: number }[]) => {
      if (!diagram) return;
      // 楽観更新（再取得で fitView がリセットされ位置が飛ぶのを防ぐ）
      setDiagram((prev) =>
        prev
          ? {
              ...prev,
              nodes: prev.nodes.map((n) => {
                const p = positions.find((q) => q.id === n.id);
                return p ? { ...n, positionX: p.positionX, positionY: p.positionY } : n;
              }),
            }
          : prev,
      );
      try {
        await dfdApi.savePositions(diagram.id, positions);
      } catch (err) {
        await resync();
        throw err;
      }
    },
    [diagram, resync],
  );

  // FUNCTION ノード → 第2レベル（その業務フローのDFD）へドリルダウン
  const handleFunctionOpen = useCallback(
    (refFlowId: string) => {
      router.push(`/dashboard/projects/${projectId}/dfd?flow=${encodeURIComponent(refFlowId)}`);
    },
    [projectId, router],
  );

  const isEmpty = !diagram || diagram.nodes.length === 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title={levelLabel}
        description={
          flowId
            ? '1つの業務フローのデータフロー図。フローの作業を「処理（FUNCTION）」として、データの受け渡しと置き場所を可視化します。'
            : 'プロジェクト全体のデータフロー図。業務フローを「処理（FUNCTION）」として、フロー間の連携をデータフローで可視化します。'
        }
        help={
          flowId
            ? '第2レベルDFDは、1つの業務フローの作業を処理として描き、外部実体・オブジェクトとのデータの受け渡しを示します。「プロジェクト全体のDFD」で第1レベルへ戻ります。'
            : '第1レベルDFDは、プロジェクトの各業務フローを1つの処理として描き、フロー間の入出力連携（FlowNodeLink）をデータフローとして示します。FUNCTIONノードを開くと、その業務フロー単体のDFD（第2レベル）へドリルダウンできます。'
        }
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="プロジェクトへ戻る"
        actions={
          <>
            <HowToPanel
              title={flowId ? '第2レベルDFDの使い方' : '第1レベルDFDの使い方'}
              steps={
                flowId
                  ? [
                      '「再生成」で、この業務フローのノードをFUNCTIONノードとして自動生成します（手動追加・位置は保持）。',
                      '「外部実体」「オブジェクト」を追加し、4辺の点をドラッグしてデータの流れをつなぎます。',
                      '矢印をダブルクリックすると、流れるデータの名前を書けます。矢印を選ぶと、情報種別を選べます。',
                      '「プロジェクト全体のDFD」で第1レベルへ、「業務フローを開く」で元の業務フローへ移ります。',
                    ]
                  : [
                      '「再生成」で、プロジェクトの業務フローをFUNCTIONノードとして自動生成します（手動追加・位置は保持）。',
                      'フロー間のデータ連携（クロスフローリンク）は、源泉フロー → 宛先フローのデータフローとして描かれます。',
                      'FUNCTIONノードをダブルクリック（または選んで「このフローを開く」）すると、その業務フロー単体のDFD（第2レベル）を同じ画面で開きます。',
                      '「図 / 一覧表」を切り替えて、データフロー一覧表でも確認できます。PNG出力で図を画像として保存できます。',
                    ]
              }
            />
            <ManualButton feature="dfd" />
            {diagram && (
              <ShareLinkDialog
                projectId={projectId}
                kind="DFD"
                targetId={diagram.id}
                viewerPath="/share/dfd"
                canEdit={canEdit}
                buttonSize="sm"
              />
            )}
            <ExportImportButton
              label={levelLabel}
              fileBaseName={flowId ? 'dfd-level2' : 'dfd-level1'}
              size="sm"
              canEdit={canEdit}
              withModeChoice={false}
              importHint={`選択した JSON でこの${flowId ? '第2' : '第1'}レベルDFDの中身（ノード・データフロー）を丸ごと置き換えます。JSON に無いノードは、手動で追加したものも自動生成したものも削除されます。機能ノードの ${flowId ? 'refNodeId（業務フローのノードへのリンク）' : 'refFlowId（業務フローへのリンク）'}は自動生成で同じノードを見つけるために使うので、書き換えないでください。このプロジェクトに無い業務フローへのリンクは外して取り込みます。`}
              getExport={() =>
                flowId ? entityJsonIo.exportFlowDfd(flowId) : entityJsonIo.exportProjectDfd(projectId)
              }
              onImport={(parsed) =>
                flowId
                  ? entityJsonIo.importFlowDfd(flowId, parsed as EntityBundle)
                  : entityJsonIo.importProjectDfd(projectId, parsed as EntityBundle)
              }
              onDone={() => void load()}
            />
          </>
        }
      />

      {flowId && (
        <nav aria-label="DFDの階層" className="flex flex-wrap items-center gap-1.5 text-sm text-gray-500">
          <Link
            href={`/dashboard/projects/${projectId}/dfd`}
            className="inline-flex items-center gap-1 text-blue-600 hover:underline"
          >
            <Share2 className="h-4 w-4" />
            プロジェクト全体のDFD
          </Link>
          <ChevronRight className="h-4 w-4 text-gray-400" />
          <span className="font-medium text-gray-700">{diagram?.title}</span>
          <Link
            href={`/dashboard/projects/${projectId}/flows/${flowId}`}
            className="ml-2 inline-flex items-center gap-1 text-blue-600 hover:underline"
          >
            <GitBranch className="h-4 w-4" />
            業務フローを開く
          </Link>
        </nav>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
        <Share2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
        <p className="text-sm text-indigo-800">
          {flowId
            ? 'この業務フローの作業を「処理（FUNCTION）」として並べ、外部実体やオブジェクトとのデータの受け渡しを表します。'
            : 'プロジェクトの業務フロー群を「処理（FUNCTION）」として並べ、フロー間の連携をデータフローとして俯瞰します。各FUNCTIONをダブルクリックすると、その業務フロー単体のDFD（第2レベル）に潜れます。'}
        </p>
      </div>

      {loading && !diagram ? (
        // スピナーは初回ロード（diagram 未取得）のみ。リフェッチ(loading=true でも diagram あり)
        // では DfdCanvas をアンマウントしない＝再マウント時の fitView で拡大率が戻るのを防ぐ。
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : error ? (
        <Card className="bg-white border-red-200">
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-red-600">{error}</p>
            <Button variant="outline" onClick={() => void load()}>
              再読み込み
            </Button>
          </CardContent>
        </Card>
      ) : isEmpty ? (
        <Card className="bg-white border-gray-200">
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-gray-500">
              {levelLabel}はまだ生成されていません。{canEdit ? `「DFDを生成」で${flowId ? 'この業務フローのノード' : 'プロジェクトの業務フロー'}から自動生成します。` : '編集権限がないため生成できません。'}
            </p>
            {canEdit && (
            <Button onClick={handleRegenerate} disabled={busy}>
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Network className="mr-2 h-4 w-4" />
              )}
              DFDを生成
            </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* 未統合データストアのバナー: オブジェクト（共通マスタ）に統合して名前を一元管理する */}
          {diagram && diagram.unlinkedDataStoreCount > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <Boxes className="h-5 w-5 shrink-0 text-amber-600" />
              <p className="min-w-[200px] flex-1 text-sm text-amber-800">
                未統合のデータストアが {diagram.unlinkedDataStoreCount} 件あります。
                オブジェクト（共通マスタ）に統合すると、オブジェクトマップ・ER図と名前が同期されます。
              </p>
              {canEdit && (
              <Button
                size="sm"
                onClick={handleIntegrateDataStores}
                disabled={integrating}
                className="bg-amber-600 text-white hover:bg-amber-700"
              >
                {integrating ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Boxes className="mr-1.5 h-4 w-4" />
                )}
                オブジェクトに統合
              </Button>
              )}
            </div>
          )}

          {/* 図 / 一覧表 サブ切替 */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setView('diagram')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                view === 'diagram'
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              <Network className="h-4 w-4" />図
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                view === 'table'
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              <Table2 className="h-4 w-4" />一覧表
            </button>
          </div>

          {view === 'diagram' && diagram ? (
            <div className="h-[calc(100vh-320px)] overflow-hidden rounded-lg border border-gray-200">
              <DfdCanvas
                diagram={diagram}
                projectId={projectId}
                informationTypes={informationTypes}
                dataObjects={dataObjects}
                onAddNode={ro(handleAddNode)}
                onUpdateNode={ro(handleUpdateNode)}
                onDeleteNode={ro(handleDeleteNode)}
                onAddFlow={ro(handleAddFlow)}
                onUpdateFlow={ro(handleUpdateFlow)}
                onReconnectFlow={ro(handleReconnectFlow)}
                onDeleteFlow={ro(handleDeleteFlow)}
                onSavePositions={ro(handleSavePositions)}
                onRegenerate={ro(handleRegenerate)}
                onFunctionOpen={flowId ? undefined : handleFunctionOpen}
                annotations={annotations}
                onAddAnnotation={ro(handleAddAnnotation)}
                onUpdateAnnotation={ro(handleUpdateAnnotation)}
                onDeleteAnnotation={ro(handleDeleteAnnotation)}
              />
            </div>
          ) : diagram ? (
            <DataFlowTable diagram={diagram} informationTypes={informationTypes} />
          ) : null}
        </>
      )}

      {/* 情報種別レジストリ（プロジェクト単位。DFDの有無に関わらず常時表示） */}
      {!loading && !error && (
        <EditGate dim={false}>
          <InformationTypeRegistry projectId={projectId} onInformationTypesChange={setInformationTypes} />
        </EditGate>
      )}
    </div>
  );
}
