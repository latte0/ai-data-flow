'use client';

/**
 * 背景・目的ページ（プロジェクト憲章）。
 *
 * - 背景 / 目的 / 成功基準の文章（前からある列）は「まとめ」の欄としてそのまま残し、
 *   その下に小項目と表を置く。小項目・表・人もの金の9マスは ProjectCharter.details（JSON）。
 * - ステークホルダーは前からあるマスタを直接編集する（ここには二重に持たない）。
 * - 要求・制約・リスクなどは、それぞれの画面への案内と件数だけを出す。
 * - 保存は入力欄から離れたときに、変えた項目だけを送る（useBackgroundData）。
 */

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Landmark, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { HowToPanel } from '@/components/ui/how-to-panel';
import { HelpTooltip } from '@/components/ui/help-tooltip';
import { ManualButton } from '@/components/ui/manual-dialog';
import { useReadOnly } from '@/components/read-only-context';
import { EditGate } from '@/components/edit-gate';
import { ProjectBundleIo } from '@/components/io/ProjectBundleIo';
import { Card, CardContent } from '@/components/ui/card';
import { AutosaveText } from '@/components/background/autosave-text';
import { EditableRows } from '@/components/background/editable-rows';
import { RelatedFiles } from '@/components/background/related-files';
import { RelatedLinks } from '@/components/background/related-links';
import { ResourceGrid } from '@/components/background/resource-grid';
import { StakeholderSection } from '@/components/background/stakeholder-section';
import { useBackgroundData } from '@/components/background/use-background-data';
import {
  BACKGROUND_FIELDS,
  CRITERION_FIELDS,
  GOAL_FIELDS,
  PURPOSE_FIELDS,
  SCOPE_FIELDS,
  SUMMARY_FIELDS,
  charterProgress,
  normalizeDetails,
  type CharterDetailsPatch,
  type CharterField,
  type Progress,
} from '@/lib/charter-details';
import { listRoles } from '@/lib/stakeholders';

const GOAL_COLUMNS = GOAL_FIELDS.map((f) => ({ ...f, width: f.key === 'goal' ? 'minmax(0,1.8fr)' : undefined }));
const CRITERION_COLUMNS = CRITERION_FIELDS.map((f) => ({
  ...f,
  width: f.key === 'criterion' ? 'minmax(0,1.8fr)' : f.key === 'method' ? 'minmax(0,1.5fr)' : undefined,
}));

export default function BackgroundPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  // 案件が変わったら、保存待ちの入力ごと作り直す。
  return <BackgroundContent key={projectId} projectId={projectId} />;
}

function BackgroundContent({ projectId }: { projectId: string }) {
  const { canEdit } = useReadOnly();
  const data = useBackgroundData(projectId);
  const { charter, saveCharter } = data;
  const [roleNames, setRoleNames] = useState<string[]>([]);

  useEffect(() => {
    // 役割の候補。取れなくても自由に書けるので、失敗は知らせない。
    listRoles(projectId)
      .then((roles) => setRoleNames(Array.from(new Set(roles.map((r) => r.name)))))
      .catch(() => {});
  }, [projectId]);

  const details = normalizeDetails(charter?.details);
  const progress = charterProgress(charter);
  const saveDetails = (key: string, patch: CharterDetailsPatch) => saveCharter(key, { details: patch });

  const summary = (key: keyof typeof SUMMARY_FIELDS) => (
    <Field label={SUMMARY_FIELDS[key].label}>
      <AutosaveText
        label={SUMMARY_FIELDS[key].label}
        value={charter?.[key] ?? ''}
        placeholder={SUMMARY_FIELDS[key].example}
        rows={3}
        onSave={(value) => saveCharter(key, { [key]: value || null })}
      />
    </Field>
  );

  const sections = [
    { id: 'background', label: '背景', progress: progress.background },
    { id: 'purpose', label: '目的', progress: progress.purpose },
    { id: 'success', label: '成功基準', progress: progress.success },
    { id: 'resources', label: '人・もの・金', progress: progress.resources },
    { id: 'stakeholders', label: 'ステークホルダー', text: `${data.stakeholders.length}人` },
    { id: 'scope', label: '範囲・予算', progress: progress.scope },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Landmark className="h-5 w-5 text-primary" />
            背景・目的
          </span>
        }
        description="なぜやるのか・何を達成するのか・何をもって成功とするかを書きます。会社の人・もの・金のいまと目標、関わる人もここにまとめます。"
        help="プロジェクトの土台になる項目を1ページにまとめた画面です。すべて埋める必要はありません。分かるところから書き、分かったら足してください。入力欄から離れると自動で保存されます。"
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="プロジェクトへ戻る"
        actions={
          <>
            <HowToPanel
              steps={[
                '「背景」「目的」「成功基準」は、上の「まとめ」に全体の文章を、下の小さな欄に中身を分けて書きます。入力欄から離れると自動保存されます。',
                '「測れる目標」と「成功基準の表」は、「追加」で行を足し、数字・期限・判定する人まで書きます。',
                '「人・もの・金」は、会社のいま（ASIS）・めざす状態（TOBE）・その差（GAP）を9つの欄に書きます。',
                '「ステークホルダー」で、スポンサーと承認者を選び、関わる人を追加します。ステークホルダー管理の画面と同じデータです。',
                '「範囲・予算」に、やること・やらないこと・予算を書きます。1件ずつの管理は、下の「ほかの画面で管理している項目」から開きます。',
                '「関連資料」に企画書・現状資料などのファイルをドラッグ＆ドロップで添付します（全形式・複数可）。',
              ]}
            />
            <ManualButton feature="charter" />
            <ProjectBundleIo
              projectId={projectId}
              canEdit={canEdit}
              onDone={() => {
                if (typeof window !== 'undefined') window.location.reload();
              }}
            />
          </>
        }
      />

      {data.loadError ? (
        <Alert message={data.loadError} action="読み込み直す" onAction={() => window.location.reload()} />
      ) : data.loading ? (
        <div className="flex h-[200px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="sticky top-[calc(3.8rem+var(--safe-top))] z-20 -mx-1 space-y-2 bg-background px-1 py-2 lg:top-0">
            <nav aria-label="記入のようす" className="flex gap-2 overflow-x-auto pb-1">
              {sections.map((s) => (
                <ProgressLink key={s.id} {...s} />
              ))}
              <SaveStatus saving={data.saving} />
            </nav>
            {data.error && (
              <Alert
                message={
                  data.unsavedCount > 0
                    ? `${data.error}。書いた内容はこの画面に残っています（${data.unsavedCount}か所）。`
                    : `${data.error}。元の表示に戻しました。`
                }
                action={data.unsavedCount > 0 ? 'もう一度保存' : undefined}
                onAction={data.retry}
              />
            )}
          </div>

          <EditGate dim={false} className="space-y-6">
            <Section id="background" title="背景" help="なぜこのプロジェクトを始めるのかを書きます。">
              {summary('background')}
              <div className="grid gap-4 md:grid-cols-2">
                {BACKGROUND_FIELDS.map((f) => (
                  <DetailField
                    key={f.key}
                    field={f}
                    value={details.background[f.key]}
                    onSave={(value) => saveDetails(`background:${f.key}`, { background: { [f.key]: value } })}
                  />
                ))}
              </div>
            </Section>

            <Section
              id="purpose"
              title="目的"
              help="このプロジェクトで何を達成したいかを書きます。数字で測れるものは「測れる目標」の表に入れます。"
            >
              {summary('purpose')}
              <div className="grid gap-4 md:grid-cols-2">
                {PURPOSE_FIELDS.map((f) => (
                  <DetailField
                    key={f.key}
                    field={f}
                    value={details.purpose[f.key]}
                    onSave={(value) => saveDetails(`purpose:${f.key}`, { purpose: { [f.key]: value } })}
                  />
                ))}
              </div>
              <EditableRows
                title="測れる目標"
                addLabel="目標を追加"
                columns={GOAL_COLUMNS}
                rows={details.purpose.goals}
                onChange={(id, change) =>
                  saveDetails(`goals:${id}:${Object.keys(change).join()}`, { purpose: { goals: [{ id, ...change }] } })
                }
                onDelete={(id) => saveDetails(`goals:${id}`, { purpose: { goals: [{ id, deleted: true }] } })}
              />
            </Section>

            <Section
              id="success"
              title="成功基準"
              help="何をもって成功とするかを書きます。だれが・いつ・どう確かめるかまで決めておくと、あとで意見が割れません。"
            >
              {summary('successCriteria')}
              <EditableRows
                title="成功基準の表"
                addLabel="基準を追加"
                columns={CRITERION_COLUMNS}
                rows={details.success.criteria}
                onChange={(id, change) =>
                  saveDetails(`criteria:${id}:${Object.keys(change).join()}`, {
                    success: { criteria: [{ id, ...change }] },
                  })
                }
                onDelete={(id) => saveDetails(`criteria:${id}`, { success: { criteria: [{ id, deleted: true }] } })}
              />
            </Section>

            <Section
              id="resources"
              title="人・もの・金"
              hint="会社として、いまどうで、どうしたいか"
              help="会社の人・もの・金について、いまの状態（ASIS）、めざす状態（TOBE）、その差（GAP）を書きます。業務の流れの ASIS / TOBE は業務フローの画面で描きます。"
            >
              <ResourceGrid value={details.resources} onSave={saveDetails} />
            </Section>

            <Section
              id="stakeholders"
              title="ステークホルダー"
              hint="関わる人と、決める人"
              help="ステークホルダー管理の画面と同じデータです。どちらで直しても、もう一方に反映されます。"
            >
              <StakeholderSection
                projectId={projectId}
                stakeholders={data.stakeholders}
                roleNames={roleNames}
                sponsorId={charter?.sponsorStakeholderId ?? null}
                approverId={charter?.approverStakeholderId ?? null}
                loadError={data.stakeholderError}
                onSelect={(key, id) => saveCharter(key, { [key]: id }, { revertOnError: true })}
                onChange={data.saveStakeholder}
                onCreate={data.addStakeholder}
              />
            </Section>

            <Section
              id="scope"
              title="範囲・予算"
              help="どこまでをこのプロジェクトでやるか、いくらまで使えるかを文章で書きます。"
            >
              <div className="grid gap-4 md:grid-cols-3">
                {SCOPE_FIELDS.map((f) => (
                  <DetailField
                    key={f.key}
                    field={f}
                    value={charter?.[f.key] ?? ''}
                    rows={3}
                    onSave={(value) => saveCharter(f.key, { [f.key]: value || null })}
                  />
                ))}
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-gray-700">ほかの画面で管理している項目</h3>
                <RelatedLinks projectId={projectId} />
              </div>
            </Section>

            <RelatedFiles projectId={projectId} />
          </EditGate>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 小さな部品
// ---------------------------------------------------------------------------

function Alert({ message, action, onAction }: { message: string; action?: string; onAction: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
    >
      <span>{message}</span>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium hover:bg-red-100"
        >
          {action}
        </button>
      )}
    </div>
  );
}

/** 「背景 2/5」のような記入のようす。押すとその場所へ移る。 */
function ProgressLink({
  id,
  label,
  progress,
  text,
}: {
  id: string;
  label: string;
  progress?: Progress;
  text?: string;
}) {
  return (
    <a
      href={`#${id}`}
      className="shrink-0 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-700 hover:border-primary"
    >
      <span className="whitespace-nowrap">
        {label}
        <span className="ml-1.5 font-semibold tabular-nums text-[#050f3e]">
          {progress ? `${progress.filled}/${progress.total}` : text}
        </span>
      </span>
      <span
        className={`mt-1 block h-1 overflow-hidden rounded-full ${progress ? 'bg-gray-100' : ''}`}
        aria-hidden="true"
      >
        {progress && (
          <span
            className="block h-full rounded-full bg-primary"
            style={{ width: `${(progress.filled / progress.total) * 100}%` }}
          />
        )}
      </span>
    </a>
  );
}

function SaveStatus({ saving }: { saving: boolean }) {
  return (
    <span role="status" className="ml-auto flex shrink-0 items-center gap-1 px-1 text-xs text-gray-500">
      {saving && (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          保存中…
        </>
      )}
    </span>
  );
}

function Section({
  id,
  title,
  hint,
  help,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  help: string;
  children: React.ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-[calc(8.5rem+var(--safe-top))] border-gray-200 bg-white lg:scroll-mt-20">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-sm font-semibold text-[#050f3e]">{title}</h2>
          <HelpTooltip text={help} />
          {hint && <span className="text-xs text-gray-500">{hint}</span>}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold text-gray-700">
        {label}
        {hint && <span className="ml-1.5 font-normal text-gray-500">{hint}</span>}
      </p>
      {children}
    </div>
  );
}

function DetailField({
  field,
  value,
  rows = 2,
  onSave,
}: {
  field: CharterField<string>;
  value: string;
  rows?: number;
  onSave: (value: string) => void;
}) {
  return (
    <Field label={field.label} hint={field.hint}>
      <AutosaveText label={field.label} value={value} placeholder={field.example} rows={rows} onSave={onSave} />
    </Field>
  );
}
