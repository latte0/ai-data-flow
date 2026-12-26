import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/persistence/prisma/prisma.service';
import { GetRiskCategoriesUseCase } from '../risk-category/get-risk-categories.use-case';
import { collectRiskSigns, type RiskSign, type RiskSignDraft } from './risk-signs';

export interface RiskSignOutput extends Omit<RiskSign, 'risk'> {
  risk: Omit<RiskSignDraft, 'categoryName'> & { categoryId: string | null };
  /** この兆しから登録したリスク（終わったものは除く） */
  registeredRiskId: string | null;
}

/** 自動の点検の結果を返す。読むたびに今の記録で見直す（AI は使わない）。 */
@Injectable()
export class GetRiskSignsUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly riskCategories: GetRiskCategoriesUseCase,
  ) {}

  async execute({ userId, projectId }: { userId: string; projectId: string }): Promise<RiskSignOutput[]> {
    // 会社の参加者かどうかも、ここで確かめる
    const categories = await this.riskCategories.execute({ userId, projectId });
    const [signs, registered] = await Promise.all([
      collectRiskSigns(this.prisma, projectId),
      this.prisma.risk.findMany({
        where: {
          projectId,
          signKey: { not: null },
          OR: [{ lifecycle: null }, { lifecycle: { not: 'CLOSED' } }],
        },
        select: { id: true, signKey: true },
      }),
    ]);
    const riskOf = new Map(registered.map((r) => [r.signKey, r.id]));
    return signs.map(({ risk: { categoryName, ...risk }, ...sign }) => ({
      ...sign,
      risk: { ...risk, categoryId: categories.find((c) => c.name === categoryName)?.id ?? null },
      registeredRiskId: riskOf.get(sign.key) ?? null,
    }));
  }
}
