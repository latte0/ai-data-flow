import { BaseEntity } from './base.entity';
import { ValidationError } from '../errors';
import { normalizeSourceLinks } from '../value-objects/source-links.vo';
import {
  ApprovalStatus,
  computeApprovalStatus,
} from '../value-objects/approval.vo';

export interface CreateDailyDigestProps {
  projectId: string;
  date: Date;
  title?: string | null;
  content: string;
  sources?: string | null;
  sourceLinks?: string[];
}

export interface ReconstructDailyDigestProps {
  id: string;
  projectId: string;
  date: Date;
  title: string | null;
  content: string;
  sources: string | null;
  sourceLinks: string[];
  approvedAt: Date | null;
  approvedByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 日次ダイジェストエンティティ
 * Chat/メール/Drive更新などの生ログを、その日の人間可読な要約として1件記録する。
 * 要約自体はエージェント（呼び出し側）が作る。brain-proは「置き場＋横断検索・権限」を担う。
 * projectId + date で一意（1プロジェクト・1日につき1件）。
 */
export class DailyDigest extends BaseEntity {
  private readonly _projectId: string;
  private readonly _date: Date;
  private _title: string | null;
  private _content: string;
  private _sources: string | null;
  private _sourceLinks: string[];
  private _approvedAt: Date | null;
  private _approvedByEmail: string | null;

  private constructor(
    id: string,
    projectId: string,
    date: Date,
    title: string | null,
    content: string,
    sources: string | null,
    sourceLinks: string[],
    approvedAt: Date | null,
    approvedByEmail: string | null,
    createdAt: Date,
    updatedAt: Date,
  ) {
    super(id, createdAt, updatedAt);
    this._projectId = projectId;
    this._date = date;
    this._title = title;
    this._content = content;
    this._sources = sources;
    this._sourceLinks = sourceLinks;
    this._approvedAt = approvedAt;
    this._approvedByEmail = approvedByEmail;
  }

  static create(props: CreateDailyDigestProps, id: string): DailyDigest {
    if (!props.projectId) {
      throw new ValidationError('Project ID is required');
    }
    if (!props.date) {
      throw new ValidationError('Digest date is required');
    }
    const content = props.content?.trim();
    if (!content || content.length < 1) {
      throw new ValidationError('Digest content is required');
    }
    const now = new Date();
    return new DailyDigest(
      id,
      props.projectId,
      props.date,
      props.title?.trim() || null,
      content,
      props.sources ?? null,
      normalizeSourceLinks(props.sourceLinks),
      null,
      null,
      now,
      now,
    );
  }

  static reconstruct(props: ReconstructDailyDigestProps): DailyDigest {
    return new DailyDigest(
      props.id,
      props.projectId,
      props.date,
      props.title,
      props.content,
      props.sources,
      props.sourceLinks,
      props.approvedAt,
      props.approvedByEmail,
      props.createdAt,
      props.updatedAt,
    );
  }

  // ========== ビジネスロジック ==========

  update(props: {
    title?: string | null;
    content?: string;
    sources?: string | null;
    sourceLinks?: string[];
  }): void {
    if (props.title !== undefined) {
      this._title = props.title?.trim() || null;
    }
    if (props.content !== undefined) {
      const trimmed = props.content?.trim();
      if (!trimmed || trimmed.length < 1) {
        throw new ValidationError('Digest content is required');
      }
      this._content = trimmed;
    }
    if (props.sources !== undefined) {
      this._sources = props.sources ?? null;
    }
    if (props.sourceLinks !== undefined) {
      this._sourceLinks = normalizeSourceLinks(props.sourceLinks);
    }
    this.touch();
  }

  /**
   * 人が現在の内容を確認・承認したことを記録する。
   * approvedAt と updatedAt を同一時刻にセットすることで、以降 update() が呼ばれ
   * updatedAt だけが進むと自動的に「承認後に書き換えられた」状態になる。
   */
  approve(approvedByEmail: string): void {
    const now = new Date();
    this._approvedAt = now;
    this._approvedByEmail = approvedByEmail;
    this._updatedAt = now;
  }

  // ========== Getter ==========

  get projectId(): string {
    return this._projectId;
  }

  get date(): Date {
    return this._date;
  }

  get title(): string | null {
    return this._title;
  }

  get content(): string {
    return this._content;
  }

  get sources(): string | null {
    return this._sources;
  }

  get sourceLinks(): string[] {
    return this._sourceLinks;
  }

  get approvedAt(): Date | null {
    return this._approvedAt;
  }

  get approvedByEmail(): string | null {
    return this._approvedByEmail;
  }

  get approvalStatus(): ApprovalStatus {
    return computeApprovalStatus(this._approvedAt, this._updatedAt);
  }
}
