import { Risk } from '../../../domain';
import { ReviewRiskUseCase, type RiskReviewResult } from './review-risk.use-case';

async function review(props: Record<string, unknown>, result: RiskReviewResult) {
  const risk = Risk.create({ projectId: 'p1', event: '遅れる', lifecycle: 'MONITORING', ...props }, 'r1');
  const repository = { findById: jest.fn().mockResolvedValue(risk), save: jest.fn() };
  const access = { assertPrincipalAccess: jest.fn() };
  const out = await new ReviewRiskUseCase(repository as never, access as never).execute({
    principal: { id: 'u1' } as never, id: 'r1', result,
  });
  expect(access.assertPrincipalAccess).toHaveBeenCalledWith({ id: 'u1' }, 'p1', 'edit');
  expect(repository.save).toHaveBeenCalledWith(risk);
  expect(Date.now() - out.reviewedAt!.getTime()).toBeLessThan(5000);
  return [out.probabilityScore, out.impactScore, out.lifecycle];
}

describe('ReviewRiskUseCase（週1回の見直し）', () => {
  it('変わらない: 見直した日時だけを残す', async () => {
    expect(await review({ probabilityScore: 3, impactScore: 4 }, 'SAME')).toEqual([3, 4, 'MONITORING']);
  });

  it('大きくなった: 起きやすさを1つ上げ、いちばん上なら影響を上げる。どちらも5ならそのまま', async () => {
    expect(await review({ probabilityScore: 3, impactScore: 4 }, 'GREW')).toEqual([4, 4, 'MONITORING']);
    expect(await review({ probabilityScore: 5, impactScore: 4 }, 'GREW')).toEqual([5, 5, 'MONITORING']);
    expect(await review({ probabilityScore: 5, impactScore: 5 }, 'GREW')).toEqual([5, 5, 'MONITORING']);
  });

  it('大きくなった: まだ見積もっていないものは「起きやすい・一部が遅れる」から始める', async () => {
    expect(await review({}, 'GREW')).toEqual([4, 3, 'MONITORING']);
  });

  it('終わった: 状況を終わりにする', async () => {
    expect(await review({ probabilityScore: 3, impactScore: 4 }, 'CLOSED')).toEqual([3, 4, 'CLOSED']);
  });

  it('リスクがなければ、保存しないで断る', async () => {
    const repository = { findById: jest.fn().mockResolvedValue(null), save: jest.fn() };
    const useCase = new ReviewRiskUseCase(repository as never, {} as never);
    await expect(useCase.execute({ principal: {} as never, id: 'x', result: 'SAME' })).rejects.toThrow('not found');
    expect(repository.save).not.toHaveBeenCalled();
  });
});
