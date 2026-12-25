import { Inject, Injectable } from '@nestjs/common';
import {
  Task,
  TaskStatus,
  TaskPriority,
  TaskIssueType,
  ITaskRepository,
  TASK_REPOSITORY,
  ProjectRepository,
  PROJECT_REPOSITORY,
  OrganizationRepository,
  ORGANIZATION_REPOSITORY,
  EntityNotFoundError,
  ForbiddenError,
  UpdateTaskProps,
  parseJstDay,
} from '../../../domain';
import {
  ProjectAccessService,
  AccessPrincipal,
} from '../../../infrastructure/services/project-access.service';
import { isAncestorOf } from './task-graph';

export interface ImportBacklogTasksInput {
  userId: string;
  principal: AccessPrincipal;
  projectId: string;
  /** Backlog 課題 CSV のテキスト全体（UTF-8。frontend で SJIS→UTF-8 デコード済みを受ける）。 */
  csv: string;
}

export interface ImportBacklogTasksRowError {
  /** 1始まりのデータ行番号（ヘッダ行を除いた行）。 */
  row: number;
  message: string;
}

export interface ImportBacklogTasksOutput {
  created: number;
  /** 課題キーが一致した既存タスクの更新件数。 */
  updated: number;
  skipped: number;
  errors: ImportBacklogTasksRowError[];
}

/**
 * 1リクエストで取り込めるデータ行数の上限。
 * 取込はトランザクション境界が無く1行ずつ逐次 DB 往復するため、上限を設けて
 * 部分取込・単一リクエストの長時間化（プロキシ/サーバのタイムアウト）を防ぐ。
 */
const MAX_IMPORT_ROWS = 2000;

/**
 * Backlog（nulab）の課題エクスポート CSV を Task に取り込むユースケース。
 *
 * - CSV はヘッダ行（日本語）から列インデックスを動的に特定する（列順非依存）。
 * - 状態/優先度の日本語値は対応表で enum に写像し、未知値は安全な既定にフォールバックする。
 * - 課題キーのある行は sourceKey='BACKLOG:<課題キー>' で冪等に upsert する（再取込で重複しない）。
 *   キーのない行は照合できないため、毎回新規作成する。
 * - 親課題はキー（例: PROJ-12）で参照されるため 2 パスで解決する:
 *     1) 全行を Task として作成 / 更新し「キー → TaskId」マップを作る
 *     2) 親課題キーがある行は parentId を設定して更新する（自己/循環/未知キーは無視）
 */
@Injectable()
export class ImportBacklogTasksUseCase {
  constructor(
    @Inject(TASK_REPOSITORY)
    private readonly taskRepository: ITaskRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(
    input: ImportBacklogTasksInput,
  ): Promise<ImportBacklogTasksOutput> {
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', input.projectId);
    }

    const isMember = await this.organizationRepository.isMember(
      project.organizationId,
      input.userId,
    );
    if (!isMember) {
      throw new ForbiddenError('You are not a member of this organization');
    }

    // プロジェクト単位 RBAC: 取り込みは書込のため edit 強制
    await this.projectAccess.assertPrincipalAccess(
      input.principal,
      input.projectId,
      'edit',
    );

    const errors: ImportBacklogTasksRowError[] = [];

    // ===== CSV パース =====
    const rows = parseCsv(input.csv);
    if (rows.length === 0) {
      return { created: 0, updated: 0, skipped: 0, errors: [] };
    }

    const header = rows[0];
    const col = buildColumnIndex(header);
    if (col.title === undefined) {
      return {
        created: 0,
        updated: 0,
        skipped: 0,
        errors: [
          {
            row: 0,
            message:
              'CSVヘッダに「件名」列が見つかりません（必須）。Backlog の課題エクスポート CSV を貼り付けてください。',
          },
        ],
      };
    }

    const dataRows = rows.slice(1);

    // 取込は1行ずつ逐次 DB 往復するため、行数に上限を設ける。
    // 上限超過は何も作成せずエラーで返す（部分取込・長時間化・タイムアウトの防止）。
    if (dataRows.length > MAX_IMPORT_ROWS) {
      return {
        created: 0,
        updated: 0,
        skipped: 0,
        errors: [
          {
            row: 0,
            message: `取込可能な行数の上限（${MAX_IMPORT_ROWS}行）を超えています（${dataRows.length}行）。CSVを分割して取り込んでください。`,
          },
        ],
      };
    }

    // ===== パス1: 全行を作成 / 更新し、キー→TaskId を記録 =====
    const existingTasks = await this.taskRepository.findByProjectId(input.projectId);
    const existingBySourceKey = new Map(
      existingTasks.flatMap((t) => (t.sourceKey ? [[t.sourceKey, t] as const] : [])),
    );
    /** Backlog の課題キー（例: PROJ-12）→ Task ID */
    const keyToTaskId = new Map<string, string>();
    /** 取り込んだ行（親/Epic 解決パスで使う）。 */
    const imported: Array<{
      rowNo: number;
      taskId: string;
      parentKey: string;
      epicKey: string;
    }> = [];
    let created = 0;
    let updated = 0;

    for (let i = 0; i < dataRows.length; i++) {
      const rowNo = i + 1; // 1始まり（ヘッダを除くデータ行番号）
      const fields = dataRows[i];

      // 完全な空行（全セル空）はスキップ（エラーにしない）
      if (fields.every((f) => f.trim() === '')) continue;

      const title = cell(fields, col.title).trim();
      if (!title) {
        errors.push({ row: rowNo, message: '件名（title）が空のためスキップしました' });
        continue;
      }

      try {
        const key = cell(fields, col.key).trim();
        const sourceKey = key ? `BACKLOG:${key}` : null;
        const existing = sourceKey ? existingBySourceKey.get(sourceKey) : undefined;
        let task: Task;
        if (existing) {
          task = existing;
          task.update(buildUpdateProps(fields, col, title));
        } else {
          task = Task.create(
            {
              projectId: input.projectId,
              sourceKey,
              title,
              description: optional(cell(fields, col.description)),
              status: mapStatus(cell(fields, col.status)),
              priority: mapPriority(cell(fields, col.priority)),
              issueType: mapIssueType(cell(fields, col.issueType)),
              storyPoints: parseStoryPoints(cell(fields, col.storyPoints)),
              sprint: optional(cell(fields, col.sprint)),
              assigneeName: optional(cell(fields, col.assigneeName)),
              startDate: parseJstDay(cell(fields, col.startDate)),
              dueDate: parseJstDay(cell(fields, col.dueDate)),
              estimatedHours: parseHours(cell(fields, col.estimatedHours)),
              actualHours: parseHours(cell(fields, col.actualHours)),
              category: optional(cell(fields, col.category)),
              milestone: optional(cell(fields, col.milestone)),
            },
            this.taskRepository.generateId(),
          );
        }
        await this.taskRepository.save(task);

        if (key && keyToTaskId.has(key)) {
          // 課題キーは本来一意。連結貼付などで重なったときは 1 件にまとめて知らせる。
          errors.push({
            row: rowNo,
            message: `課題キー「${key}」が重複しています。前の行と同じタスクとして、この行の内容で上書きしました`,
          });
        } else if (existing) {
          updated++;
        } else {
          created++;
        }
        if (sourceKey) {
          existingBySourceKey.set(sourceKey, task);
          keyToTaskId.set(key, task.id);
        }
        imported.push({
          rowNo,
          taskId: task.id,
          parentKey: cell(fields, col.parentKey).trim(),
          epicKey: cell(fields, col.epicKey).trim(),
        });
      } catch (e) {
        errors.push({
          row: rowNo,
          message: (e as Error)?.message ?? String(e),
        });
      }
    }

    // ===== パス2: 親課題キーを解決して parentId を設定 =====
    //
    // 循環防止: parentId グラフはコードベース全体で「循環なし」を前提とする
    // （UpdateTaskUseCase.wouldCreateCycle / rollupAncestorDates 等）。既存タスクは画面で
    // 親子を付け替えられているかもしれないので、現在の親リンクも含めた上で祖先を辿り、
    // 循環を作るリンクは適用せずエラー行として記録する。
    const parentOf = new Map(existingTasks.map((t) => [t.id, t.parentId]));
    for (const entry of imported) {
      if (!entry.parentKey) continue;
      const parentId = keyToTaskId.get(entry.parentKey);
      // 未知キー / 自己参照は無視（親は変えない）
      if (!parentId || parentId === entry.taskId) continue;
      if (isAncestorOf(parentOf, entry.taskId, parentId)) {
        errors.push({
          row: entry.rowNo,
          message: `親課題「${entry.parentKey}」を設定すると循環参照になるため、親を変更しませんでした`,
        });
        continue;
      }

      try {
        const task = await this.taskRepository.findById(entry.taskId);
        if (!task) continue;
        task.reparent(parentId);
        await this.taskRepository.save(task);
        parentOf.set(entry.taskId, parentId);
      } catch (e) {
        errors.push({
          row: entry.rowNo,
          message: `親課題の紐付けに失敗しました: ${(e as Error)?.message ?? String(e)}`,
        });
      }
    }

    // ===== パス3: Epic Link キーを解決して epicId を設定 =====
    // 親課題（parentId）とは別系統の自己FK。未知キー/自己参照は安全側で無視。
    for (const entry of imported) {
      if (!entry.epicKey) continue;
      const epicId = keyToTaskId.get(entry.epicKey);
      if (!epicId || epicId === entry.taskId) continue;
      try {
        const task = await this.taskRepository.findById(entry.taskId);
        if (!task) continue;
        task.update({ epicId });
        await this.taskRepository.save(task);
      } catch (e) {
        errors.push({
          row: entry.rowNo,
          message: `Epic の紐付けに失敗しました: ${(e as Error)?.message ?? String(e)}`,
        });
      }
    }

    return { created, updated, skipped: dataRows.length - created - updated, errors };
  }
}

/**
 * 確定済みの親リンク（childTaskId -> parentTaskId）の上で、
 * childId に parentId を親として設定すると循環になるかを判定する。
 *
 * parentId から祖先方向（appliedParent を辿る）に進み、childId に到達すれば循環。
 * 直接自己参照（childId === parentId）も true を返す。
 * 訪問済みガードで既存の不正循環があっても無限ループしない。
 */
export function wouldFormCycle(
  appliedParent: Map<string, string>,
  childId: string,
  parentId: string,
): boolean {
  let current: string | undefined = parentId;
  const visited = new Set<string>();
  while (current !== undefined) {
    if (current === childId) return true;
    if (visited.has(current)) break;
    visited.add(current);
    current = appliedParent.get(current);
  }
  return false;
}

// ========== CSV パーサ ==========

/**
 * CSV テキストを行 × セルの 2 次元配列にパースする。
 * - 引用符（"）で囲まれたセル内のカンマ・改行・エスケープ（""）に対応（RFC4180 相当）。
 * - 改行は CRLF / LF / CR を許容。
 * - 先頭の BOM は除去する。
 */
export function parseCsv(input: string): string[][] {
  let text = input ?? '';
  // BOM 除去
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  const pushField = () => {
    row.push(field);
    field = '';
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  while (i < n) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ',') {
      pushField();
      i += 1;
      continue;
    }
    if (ch === '\r') {
      // CRLF or lone CR
      pushRow();
      if (text[i + 1] === '\n') i += 2;
      else i += 1;
      continue;
    }
    if (ch === '\n') {
      pushRow();
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }

  // 末尾セル/行の確定（ファイル末尾に改行が無い場合）
  if (field.length > 0 || row.length > 0) {
    pushRow();
  }

  return rows;
}

// ========== 列マッピング ==========

interface ColumnIndex {
  title?: number;
  key?: number;
  description?: number;
  status?: number;
  priority?: number;
  issueType?: number;
  epicKey?: number;
  storyPoints?: number;
  sprint?: number;
  assigneeName?: number;
  startDate?: number;
  dueDate?: number;
  estimatedHours?: number;
  actualHours?: number;
  category?: number;
  milestone?: number;
  parentKey?: number;
}

/**
 * ヘッダ行から列名 → 列インデックスを構築する（列順に依存しない）。
 * Backlog の各列名（表記ゆれ・別名）を許容する。
 */
function buildColumnIndex(header: string[]): ColumnIndex {
  const norm = (s: string) =>
    (s ?? '').replace(/^﻿/, '').replace(/\s+/g, '').trim();

  const find = (...names: string[]): number | undefined => {
    for (let i = 0; i < header.length; i++) {
      const h = norm(header[i]);
      if (names.some((name) => h === norm(name))) return i;
    }
    return undefined;
  };

  return {
    title: find('件名', 'タイトル', 'Summary'),
    key: find('キー', 'Key', '課題キー'),
    description: find('詳細', '説明', 'Description'),
    status: find('状態', 'ステータス', 'Status'),
    priority: find('優先度', 'Priority'),
    issueType: find('種別', '種別名', '課題種別', 'Issue Type', 'IssueType'),
    epicKey: find('Epic Link', 'エピック', '親Epic', '親エピック', 'EpicLink'),
    storyPoints: find(
      'Story Points',
      'ストーリーポイント',
      '見積もりポイント',
      '見積りポイント',
      'StoryPoints',
    ),
    sprint: find('Sprint', 'スプリント'),
    assigneeName: find('担当者', '担当者名', 'Assignee'),
    startDate: find('開始日', 'Start Date', 'StartDate'),
    dueDate: find('期限日', '期限', '締切', 'Due Date', 'DueDate'),
    estimatedHours: find('予定時間', '見積時間', '予定工数', 'Estimated Hours'),
    actualHours: find('実績時間', '実績工数', 'Actual Hours'),
    category: find('カテゴリー', 'カテゴリ', 'Category'),
    milestone: find('マイルストーン', 'Milestone'),
    parentKey: find('親課題', '親課題キー', '親のキー', 'Parent Issue', 'Parent'),
  };
}

/** インデックスが未特定（undefined）または範囲外の場合は空文字を返す。 */
function cell(fields: string[], index: number | undefined): string {
  if (index === undefined) return '';
  return fields[index] ?? '';
}

/** 空（trim 後）なら null、それ以外は trim 済み文字列。 */
function optional(value: string): string | null {
  const t = (value ?? '').trim();
  return t === '' ? null : t;
}

/**
 * 既存タスクの更新用 props。CSV に列があり、セルが空でない項目だけを含める
 * （列なし・空セル・読み取れない値で、画面で入れた内容を消さない）。
 */
function buildUpdateProps(
  fields: string[],
  col: ColumnIndex,
  title: string,
): UpdateTaskProps {
  const read = <T>(index: number | undefined, parse: (raw: string) => T | null): T | undefined => {
    const raw = cell(fields, index);
    return raw.trim() === '' ? undefined : (parse(raw) ?? undefined);
  };
  return {
    title,
    description: read(col.description, optional),
    status: read(col.status, mapStatus),
    priority: read(col.priority, mapPriority),
    issueType: read(col.issueType, mapIssueType),
    storyPoints: read(col.storyPoints, parseStoryPoints),
    sprint: read(col.sprint, optional),
    assigneeName: read(col.assigneeName, optional),
    startDate: read(col.startDate, parseJstDay),
    dueDate: read(col.dueDate, parseJstDay),
    estimatedHours: read(col.estimatedHours, parseHours),
    actualHours: read(col.actualHours, parseHours),
    category: read(col.category, optional),
    milestone: read(col.milestone, optional),
  };
}

// ========== enum 対応表 ==========

/**
 * Backlog の状態（日本語）→ TaskStatus。
 * 未知値は安全な既定 'OPEN'（未対応）にフォールバックする。
 */
export function mapStatus(raw: string): TaskStatus {
  const v = (raw ?? '').trim();
  switch (v) {
    case '未対応':
    case '未着手':
    case 'Open':
      return 'OPEN';
    case '処理中':
    case '対応中':
    case 'In Progress':
      return 'IN_PROGRESS';
    case '処理済み':
    case '処理済':
    case 'Resolved':
      return 'RESOLVED';
    case '完了':
    case 'クローズ':
    case 'Closed':
      return 'CLOSED';
    default:
      return 'OPEN';
  }
}

/**
 * Backlog の優先度（日本語）→ TaskPriority。
 * 未知値は安全な既定 'MEDIUM'（中）にフォールバックする。
 */
export function mapPriority(raw: string): TaskPriority {
  const v = (raw ?? '').trim();
  switch (v) {
    case '高':
    case 'High':
      return 'HIGH';
    case '中':
    case 'Normal':
    case 'Medium':
      return 'MEDIUM';
    case '低':
    case 'Low':
      return 'LOW';
    default:
      return 'MEDIUM';
  }
}

/**
 * 課題種別の原文 → TaskIssueType。Backlog（タスク/バグ/子課題 等）/ Jira 語彙双方を許容し、
 * 未知値は安全な既定 'TASK' にフォールバックする。
 */
export function mapIssueType(raw: string): TaskIssueType {
  const v = (raw ?? '').trim().toLowerCase();
  if (!v) return 'TASK';
  if (/(epic|エピック)/.test(v)) return 'EPIC';
  // Sub-task は Story / Task より先に判定（"sub-task" の "task" 誤判定を避ける）。
  if (/(sub[-\s]?task|subtask|子課題|サブタスク)/.test(v)) return 'SUBTASK';
  if (/(story|ストーリー)/.test(v)) return 'STORY';
  if (/(bug|バグ|不具合|障害)/.test(v)) return 'BUG';
  if (/(task|タスク)/.test(v)) return 'TASK';
  return 'TASK';
}

// ========== 値パーサ ==========

/** 工数文字列を数値に変換。空や不正値は null。負値は 0 に丸めず null とする。 */
function parseHours(raw: string): number | null {
  const v = (raw ?? '').trim();
  if (!v) return null;
  const num = Number(v);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

/** ストーリーポイント文字列を数値に変換。空や不正値・負値は null。 */
function parseStoryPoints(raw: string): number | null {
  const v = (raw ?? '').trim();
  if (!v) return null;
  const num = Number(v);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}
