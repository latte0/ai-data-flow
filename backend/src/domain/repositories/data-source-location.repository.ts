import { DataSourceLocation } from '../entities/data-source-location.entity';

export const DATA_SOURCE_LOCATION_REPOSITORY = Symbol(
  'IDataSourceLocationRepository',
);

export interface IDataSourceLocationRepository {
  findById(id: string): Promise<DataSourceLocation | null>;
  findByProjectId(projectId: string): Promise<DataSourceLocation[]>;
  create(location: DataSourceLocation): Promise<void>;
  update(location: DataSourceLocation): Promise<void>;
  delete(id: string): Promise<void>;
  generateId(): string;
}
