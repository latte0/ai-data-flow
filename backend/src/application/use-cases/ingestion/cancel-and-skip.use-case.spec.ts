import { CancelBatchUseCase } from './cancel-batch.use-case';
import { SkipFileUseCase } from './skip-file.use-case';
import { IngestionBatch, IngestionFile } from '../../../domain';

const file = (id: string, filename: string, status: any) =>
  IngestionFile.create({ batchId: 'b1', projectId: 'p1', sourceType: 'UPLOAD', filename, status }, id);

describe('取り込みのキャンセルとスキップ', () => {
  const access = { assertPrincipalAccess: jest.fn().mockResolvedValue(undefined) } as any;

  it('キャンセル: 待機中と、ページごとに処理中のファイルを止める。単発の処理中と完了分はそのまま', async () => {
    const files = [
      file('waiting', 'a.txt', 'PENDING'),
      file('paged', 'big.pdf', 'EXTRACTING'),
      file('single', 'photo.png', 'EXTRACTING'),
      file('done', 'b.pdf', 'SUCCEEDED'),
    ];
    const batch = IngestionBatch.create({ projectId: 'p1', name: 'b' } as any, 'b1');
    const useCase = new CancelBatchUseCase(
      { findById: jest.fn().mockResolvedValue(batch), save: jest.fn() } as any,
      { findByBatchId: jest.fn().mockResolvedValue(files), save: jest.fn() } as any,
      access,
    );
    const out = await useCase.execute({ userId: 'u', principal: { id: 'u' }, id: 'b1' });
    expect(out.status).toBe('CANCELLED');
    expect(Object.fromEntries(files.map((f) => [f.id, f.status]))).toEqual({
      waiting: 'SKIPPED', paged: 'SKIPPED', single: 'EXTRACTING', done: 'SUCCEEDED',
    });
  });

  it('スキップ: ファイルを止めたあと、バッチの件数と状態を集計し直す', async () => {
    const target = file('f1', 'a.txt', 'PENDING');
    const refreshBatch = jest.fn().mockResolvedValue(undefined);
    const save = jest.fn().mockResolvedValue(undefined);
    const useCase = new SkipFileUseCase(
      { findById: jest.fn().mockResolvedValue(target), save } as any,
      access,
      { refreshBatch } as any,
    );
    await expect(useCase.execute({ userId: 'u', principal: { id: 'u' }, id: 'f1' })).resolves.toMatchObject({ status: 'SKIPPED' });
    expect(refreshBatch).toHaveBeenCalledWith('b1');
    expect(save.mock.invocationCallOrder[0]).toBeLessThan(refreshBatch.mock.invocationCallOrder[0]);
  });
});
