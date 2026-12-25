import { Inject, Injectable, forwardRef } from '@nestjs/common';
import {
  IIngestionFileRepository,
  INGESTION_FILE_REPOSITORY,
  EntityNotFoundError,
} from '../../../domain';
import {
  ProjectAccessService,
  AccessPrincipal,
} from '../../../infrastructure/services/project-access.service';
import { KnowledgeIngestionService } from '../../../infrastructure/knowledge/knowledge-ingestion.service';
import {
  IngestionFileOutput,
  toIngestionFileOutput,
} from './ingestion-output';

export interface SkipFileInput {
  userId: string;
  principal: AccessPrincipal;
  id: string;
  reason?: string | null;
}

/**
 * 個別ファイルの手動スキップ。
 * 当該ファイルを SKIPPED にして理由を step に残す（無音で飛ばさない方針）。
 */
@Injectable()
export class SkipFileUseCase {
  constructor(
    @Inject(INGESTION_FILE_REPOSITORY)
    private readonly fileRepository: IIngestionFileRepository,
    private readonly projectAccess: ProjectAccessService,
    @Inject(forwardRef(() => KnowledgeIngestionService))
    private readonly ingestion: KnowledgeIngestionService,
  ) {}

  async execute(input: SkipFileInput): Promise<IngestionFileOutput> {
    const file = await this.fileRepository.findById(input.id);
    if (!file) {
      throw new EntityNotFoundError('IngestionFile', input.id);
    }
    await this.projectAccess.assertPrincipalAccess(
      input.principal,
      file.projectId,
      'edit',
    );

    file.skip(input.reason ?? '手動スキップ');
    await this.fileRepository.save(file);
    // バッチの件数・状態を集計し直す（最後の1件をスキップしたときに「実行中」のまま残さない）
    await this.ingestion.refreshBatch(file.batchId);

    return toIngestionFileOutput(file);
  }
}
