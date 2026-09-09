import { DataSourceLocation, ApprovalStatus } from '../../../domain';

export interface DataSourceLocationOutput {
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
  approvalStatus: ApprovalStatus;
  createdAt: Date;
  updatedAt: Date;
}

export function toDataSourceLocationOutput(
  location: DataSourceLocation,
): DataSourceLocationOutput {
  return {
    id: location.id,
    projectId: location.projectId,
    name: location.name,
    category: location.category,
    path: location.path,
    description: location.description,
    visibility: location.visibility,
    freshnessNote: location.freshnessNote,
    sourceLinks: location.sourceLinks,
    order: location.order,
    subProjectId: location.subProjectId,
    approvedAt: location.approvedAt,
    approvedByEmail: location.approvedByEmail,
    approvalStatus: location.approvalStatus,
    createdAt: location.createdAt,
    updatedAt: location.updatedAt,
  };
}
