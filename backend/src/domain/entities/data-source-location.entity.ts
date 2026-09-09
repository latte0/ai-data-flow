import { BaseEntity } from './base.entity';
import { ValidationError } from '../errors';
import { normalizeSourceLinks } from '../value-objects/source-links.vo';
import {
  ApprovalStatus,
  computeApprovalStatus,
} from '../value-objects/approval.vo';

export interface CreateDataSourceLocationProps {
  projectId: string;
  name: string;
  category?: string | null;
  path?: string | null;
  description?: string | null;
  visibility?: string | null;
  freshnessNote?: string | null;
  sourceLinks?: string[];
  order?: number;
  subProjectId?: string | null;
}

export interface ReconstructDataSourceLocationProps {
  id: string;
  projectId: string;
  name: string;
  category: string | null;
  path: string | null;
  description: string | null;
  visibility: string | null;
  freshnessNote: string | null;
  sourceLinks: string[];
  order: number;
  subProjectId: string | null;
  approvedAt: Date | null;
  approvedByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 一次データ所在エンティティ
 * まだ構造化・取り込みされていない生データの置き場（Box・共有ドライブ・個人マイドライブ・
 * Chatスペース等）を記録する登録簿。「実際に取り込む」ことは目的にせず、
 * 「どこに何があり、誰が見られるか」を横断的に示すことが目的。
 */
export class DataSourceLocation extends BaseEntity {
  private readonly _projectId: string;
  private _name: string;
  private _category: string | null;
  private _path: string | null;
  private _description: string | null;
  private _visibility: string | null;
  private _freshnessNote: string | null;
  private _sourceLinks: string[];
  private _order: number;
  private _subProjectId: string | null;
  private _approvedAt: Date | null;
  private _approvedByEmail: string | null;

  private constructor(
    id: string,
    projectId: string,
    name: string,
    category: string | null,
    path: string | null,
    description: string | null,
    visibility: string | null,
    freshnessNote: string | null,
    sourceLinks: string[],
    order: number,
    subProjectId: string | null,
    approvedAt: Date | null,
    approvedByEmail: string | null,
    createdAt: Date,
    updatedAt: Date,
  ) {
    super(id, createdAt, updatedAt);
    this._projectId = projectId;
    this._name = name;
    this._category = category;
    this._path = path;
    this._description = description;
    this._visibility = visibility;
    this._freshnessNote = freshnessNote;
    this._sourceLinks = sourceLinks;
    this._order = order;
    this._subProjectId = subProjectId;
    this._approvedAt = approvedAt;
    this._approvedByEmail = approvedByEmail;
  }

  static create(
    props: CreateDataSourceLocationProps,
    id: string,
  ): DataSourceLocation {
    if (!props.projectId) {
      throw new ValidationError('Project ID is required');
    }
    const name = props.name?.trim();
    if (!name || name.length < 1) {
      throw new ValidationError('Data source location name is required');
    }
    if (name.length > 200) {
      throw new ValidationError(
        'Data source location name must be at most 200 characters',
      );
    }
    const now = new Date();
    return new DataSourceLocation(
      id,
      props.projectId,
      name,
      props.category ?? null,
      props.path ?? null,
      props.description ?? null,
      props.visibility ?? null,
      props.freshnessNote ?? null,
      normalizeSourceLinks(props.sourceLinks),
      props.order ?? 0,
      props.subProjectId ?? null,
      null,
      null,
      now,
      now,
    );
  }

  static reconstruct(
    props: ReconstructDataSourceLocationProps,
  ): DataSourceLocation {
    return new DataSourceLocation(
      props.id,
      props.projectId,
      props.name,
      props.category,
      props.path,
      props.description,
      props.visibility,
      props.freshnessNote,
      props.sourceLinks,
      props.order,
      props.subProjectId,
      props.approvedAt,
      props.approvedByEmail,
      props.createdAt,
      props.updatedAt,
    );
  }

  // ========== ビジネスロジック ==========

  update(props: {
    name?: string;
    category?: string | null;
    path?: string | null;
    description?: string | null;
    visibility?: string | null;
    freshnessNote?: string | null;
    sourceLinks?: string[];
    order?: number;
    subProjectId?: string | null;
  }): void {
    if (props.name !== undefined) {
      const trimmed = props.name?.trim();
      if (!trimmed || trimmed.length < 1) {
        throw new ValidationError('Data source location name is required');
      }
      if (trimmed.length > 200) {
        throw new ValidationError(
          'Data source location name must be at most 200 characters',
        );
      }
      this._name = trimmed;
    }
    if (props.category !== undefined) {
      this._category = props.category ?? null;
    }
    if (props.path !== undefined) {
      this._path = props.path ?? null;
    }
    if (props.description !== undefined) {
      this._description = props.description ?? null;
    }
    if (props.visibility !== undefined) {
      this._visibility = props.visibility ?? null;
    }
    if (props.freshnessNote !== undefined) {
      this._freshnessNote = props.freshnessNote ?? null;
    }
    if (props.sourceLinks !== undefined) {
      this._sourceLinks = normalizeSourceLinks(props.sourceLinks);
    }
    if (props.order !== undefined) {
      this._order = props.order;
    }
    if (props.subProjectId !== undefined) {
      this._subProjectId = props.subProjectId ?? null;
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

  get name(): string {
    return this._name;
  }

  get category(): string | null {
    return this._category;
  }

  get path(): string | null {
    return this._path;
  }

  get description(): string | null {
    return this._description;
  }

  get visibility(): string | null {
    return this._visibility;
  }

  get freshnessNote(): string | null {
    return this._freshnessNote;
  }

  get sourceLinks(): string[] {
    return this._sourceLinks;
  }

  get order(): number {
    return this._order;
  }

  get subProjectId(): string | null {
    return this._subProjectId;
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
