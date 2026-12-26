import { Inject, Injectable } from '@nestjs/common';
import { EntityNotFoundError, IRiskRepository, RISK_REPOSITORY } from '../../../domain';
import {
  AccessPrincipal,
  ProjectAccessService,
} from '../../../infrastructure/services/project-access.service';
import { RiskOutput, toRiskOutput } from './create-risk.use-case';

export const RISK_REVIEW_RESULTS = ['SAME', 'GREW', 'CLOSED'] as const;
export type RiskReviewResult = (typeof RISK_REVIEW_RESULTS)[number];

const MAX_SCORE = 5;

/** 週1回の見直しの結果（変わらない・大きくなった・終わった）を、1つ押すだけで残す。 */
@Injectable()
export class ReviewRiskUseCase {
  constructor(
    @Inject(RISK_REPOSITORY)
    private readonly risks: IRiskRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: {
    principal: AccessPrincipal;
    id: string;
    result: RiskReviewResult;
  }): Promise<RiskOutput> {
    const risk = await this.risks.findById(input.id);
    if (!risk) throw new EntityNotFoundError('Risk', input.id);
    await this.projectAccess.assertPrincipalAccess(input.principal, risk.projectId, 'edit');

    const { probabilityScore: probability, impactScore: impact } = risk;
    risk.update({
      reviewedAt: new Date(),
      ...(input.result === 'CLOSED' ? { lifecycle: 'CLOSED' } : {}),
      ...(input.result === 'GREW' ? grow(probability, impact) : {}),
    });
    await this.risks.save(risk);
    return toRiskOutput(risk);
  }
}

function grow(probability: number | null, impact: number | null) {
  if (probability === null || impact === null) {
    return { probabilityScore: probability ?? 4, impactScore: impact ?? 3 };
  }
  return probability < MAX_SCORE
    ? { probabilityScore: probability + 1 }
    : { impactScore: Math.min(impact + 1, MAX_SCORE) };
}
