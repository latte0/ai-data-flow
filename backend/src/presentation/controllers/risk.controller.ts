import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { IsDateString, IsIn, IsString, IsOptional, IsInt, MaxLength, Min, Max } from 'class-validator';
import {
  CreateRiskUseCase,
  GetRisksUseCase,
  UpdateRiskUseCase,
  DeleteRiskUseCase,
  RiskOutput,
  SuggestRisksOutput,
  SuggestRisksUseCase,
  GetRiskSignsUseCase,
  RiskSignOutput,
  FillRisksUseCase,
  FillRisksOutput,
  ReviewRiskUseCase,
  RISK_REVIEW_RESULTS,
  RiskReviewResult,
} from '../../application';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../decorators/current-user.decorator';
import { ProjectScopedAccess } from '../decorators/project-scoped-access.decorator';
import { ProjectAccessGuard } from '../guards/project-access.guard';

// ========== DTOs ==========

class CreateRiskDto {
  @ApiPropertyOptional({ description: 'リスクID（表示用）' })
  @IsOptional()
  @IsString()
  code?: string | null;

  @ApiPropertyOptional({ description: '種別（リスク/ボトルネック）' })
  @IsOptional()
  @IsString()
  type?: string | null;

  @ApiPropertyOptional({ description: '事象内容' })
  @IsOptional()
  @IsString()
  event?: string | null;

  @ApiPropertyOptional({ description: '原因区分（人/情報/決裁/技術/外部）' })
  @IsOptional()
  @IsString()
  causeCategory?: string | null;

  @ApiPropertyOptional({ description: '発生確率（高/中/低）' })
  @IsOptional()
  @IsString()
  probability?: string | null;

  @ApiPropertyOptional({ description: '影響度（高/中/低）' })
  @IsOptional()
  @IsString()
  impact?: string | null;

  @ApiPropertyOptional({ description: '優先度' })
  @IsOptional()
  @IsString()
  priority?: string | null;

  @ApiPropertyOptional({ description: '対応策（予防・軽減）' })
  @IsOptional()
  @IsString()
  countermeasure?: string | null;

  @ApiPropertyOptional({ description: '対応MTG（要/不要）' })
  @IsOptional()
  @IsString()
  needsMtg?: string | null;

  @ApiPropertyOptional({ description: 'MTG設定日' })
  @IsOptional()
  @IsString()
  mtgDate?: string | null;

  @ApiPropertyOptional({ description: '期限' })
  @IsOptional()
  @IsString()
  deadline?: string | null;

  @ApiPropertyOptional({ description: '担当' })
  @IsOptional()
  @IsString()
  owner?: string | null;

  @ApiPropertyOptional({ description: 'ステータス' })
  @IsOptional()
  @IsString()
  status?: string | null;

  @ApiPropertyOptional({ description: '備考' })
  @IsOptional()
  @IsString()
  note?: string | null;

  @ApiPropertyOptional({ description: '並び順' })
  @IsOptional()
  @IsInt()
  order?: number;

  // --- PMBOK準拠の追加項目（全て optional・後方互換） ---

  @ApiPropertyOptional({ description: 'RBSカテゴリID（null で未分類）' })
  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @ApiPropertyOptional({ description: '対象サブ領域（サブプロジェクト）ID' })
  @IsOptional()
  @IsString()
  subProjectId?: string | null;

  @ApiPropertyOptional({ description: 'リスクオーナー（ステークホルダー）ID' })
  @IsOptional()
  @IsString()
  ownerStakeholderId?: string | null;

  @ApiPropertyOptional({ description: 'レビュー会議体（ミーティング）ID' })
  @IsOptional()
  @IsString()
  reviewMeetingId?: string | null;

  @ApiPropertyOptional({ description: '発生確率スコア（1-5）', minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  probabilityScore?: number | null;

  @ApiPropertyOptional({ description: '影響度スコア（1-5）', minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  impactScore?: number | null;

  @ApiPropertyOptional({ description: 'リスク種別（THREAT / OPPORTUNITY）' })
  @IsOptional()
  @IsString()
  riskType?: string | null;

  @ApiPropertyOptional({
    description: '対応戦略（回避/転嫁/軽減/受容/活用/共有/強化）',
  })
  @IsOptional()
  @IsString()
  strategy?: string | null;

  @ApiPropertyOptional({ description: '対応計画' })
  @IsOptional()
  @IsString()
  responsePlan?: string | null;

  @ApiPropertyOptional({ description: 'コンティンジェンシー計画' })
  @IsOptional()
  @IsString()
  contingencyPlan?: string | null;

  @ApiPropertyOptional({ description: 'トリガー条件' })
  @IsOptional()
  @IsString()
  trigger?: string | null;

  @ApiPropertyOptional({
    description:
      'ライフサイクル（IDENTIFIED / ANALYZED / RESPONDING / MONITORING / OCCURRED / CLOSED）',
  })
  @IsOptional()
  @IsString()
  lifecycle?: string | null;

  @ApiPropertyOptional({ description: '自動の点検の兆しから登録するときの、兆しの種類（signs の key）' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  signKey?: string | null;
}

class UpdateRiskDto {
  @ApiPropertyOptional({ description: 'リスクID（表示用）' })
  @IsOptional()
  @IsString()
  code?: string | null;

  @ApiPropertyOptional({ description: '種別（リスク/ボトルネック）' })
  @IsOptional()
  @IsString()
  type?: string | null;

  @ApiPropertyOptional({ description: '事象内容' })
  @IsOptional()
  @IsString()
  event?: string | null;

  @ApiPropertyOptional({ description: '原因区分（人/情報/決裁/技術/外部）' })
  @IsOptional()
  @IsString()
  causeCategory?: string | null;

  @ApiPropertyOptional({ description: '発生確率（高/中/低）' })
  @IsOptional()
  @IsString()
  probability?: string | null;

  @ApiPropertyOptional({ description: '影響度（高/中/低）' })
  @IsOptional()
  @IsString()
  impact?: string | null;

  @ApiPropertyOptional({ description: '優先度' })
  @IsOptional()
  @IsString()
  priority?: string | null;

  @ApiPropertyOptional({ description: '対応策（予防・軽減）' })
  @IsOptional()
  @IsString()
  countermeasure?: string | null;

  @ApiPropertyOptional({ description: '対応MTG（要/不要）' })
  @IsOptional()
  @IsString()
  needsMtg?: string | null;

  @ApiPropertyOptional({ description: 'MTG設定日' })
  @IsOptional()
  @IsString()
  mtgDate?: string | null;

  @ApiPropertyOptional({ description: '期限' })
  @IsOptional()
  @IsString()
  deadline?: string | null;

  @ApiPropertyOptional({ description: '担当' })
  @IsOptional()
  @IsString()
  owner?: string | null;

  @ApiPropertyOptional({ description: 'ステータス' })
  @IsOptional()
  @IsString()
  status?: string | null;

  @ApiPropertyOptional({ description: '備考' })
  @IsOptional()
  @IsString()
  note?: string | null;

  @ApiPropertyOptional({ description: '並び順' })
  @IsOptional()
  @IsInt()
  order?: number;

  // --- PMBOK準拠の追加項目（全て optional・後方互換） ---

  @ApiPropertyOptional({ description: 'RBSカテゴリID（null で未分類）' })
  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @ApiPropertyOptional({ description: '対象サブ領域（サブプロジェクト）ID' })
  @IsOptional()
  @IsString()
  subProjectId?: string | null;

  @ApiPropertyOptional({ description: 'リスクオーナー（ステークホルダー）ID' })
  @IsOptional()
  @IsString()
  ownerStakeholderId?: string | null;

  @ApiPropertyOptional({ description: 'レビュー会議体（ミーティング）ID' })
  @IsOptional()
  @IsString()
  reviewMeetingId?: string | null;

  @ApiPropertyOptional({ description: '発生確率スコア（1-5）', minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  probabilityScore?: number | null;

  @ApiPropertyOptional({ description: '影響度スコア（1-5）', minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  impactScore?: number | null;

  @ApiPropertyOptional({ description: 'リスク種別（THREAT / OPPORTUNITY）' })
  @IsOptional()
  @IsString()
  riskType?: string | null;

  @ApiPropertyOptional({
    description: '対応戦略（回避/転嫁/軽減/受容/活用/共有/強化）',
  })
  @IsOptional()
  @IsString()
  strategy?: string | null;

  @ApiPropertyOptional({ description: '対応計画' })
  @IsOptional()
  @IsString()
  responsePlan?: string | null;

  @ApiPropertyOptional({ description: 'コンティンジェンシー計画' })
  @IsOptional()
  @IsString()
  contingencyPlan?: string | null;

  @ApiPropertyOptional({ description: 'トリガー条件' })
  @IsOptional()
  @IsString()
  trigger?: string | null;

  @ApiPropertyOptional({
    description:
      'ライフサイクル（IDENTIFIED / ANALYZED / RESPONDING / MONITORING / OCCURRED / CLOSED）',
  })
  @IsOptional()
  @IsString()
  lifecycle?: string | null;

  @ApiPropertyOptional({ description: '最後に見直した日時（見直しを取り消すときに戻す。ふだんは review を使う）' })
  @IsOptional()
  @IsDateString()
  reviewedAt?: string | null;
}

class SuggestRisksDto {
  @ApiPropertyOptional({ description: '特に見てほしいこと（なくてもよい）' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  focus?: string | null;

  @ApiPropertyOptional({ description: '候補の上限（既定 8）', minimum: 1, maximum: 15 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(15)
  count?: number;

  @ApiPropertyOptional({ description: '実会議の id。指定すると、その会議の議事録・決定・宿題だけを読む' })
  @IsOptional()
  @IsString()
  meetingOccurrenceId?: string | null;

  @ApiPropertyOptional({ description: '貼り付けた議事録。登録していない会議のときに使う' })
  @IsOptional()
  @IsString()
  @MaxLength(300000)
  meetingText?: string | null;
}

class ReviewRiskDto {
  @ApiProperty({
    enum: RISK_REVIEW_RESULTS,
    description: 'SAME=変わらない / GREW=大きくなった（大きさを1つ上げる） / CLOSED=終わった',
  })
  @IsIn(RISK_REVIEW_RESULTS)
  result: RiskReviewResult;
}

@ApiTags('リスク・ボトルネック')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId/risks')
export class RiskController {
  constructor(
    private readonly createRiskUseCase: CreateRiskUseCase,
    private readonly getRisksUseCase: GetRisksUseCase,
    private readonly suggestRisksUseCase: SuggestRisksUseCase,
    private readonly getRiskSignsUseCase: GetRiskSignsUseCase,
    private readonly fillRisksUseCase: FillRisksUseCase,
  ) {}

  @Get('signs')
  @ApiOperation({
    summary: '自動の点検（リスクの兆し）',
    description:
      '確認事項・タスク・日程・決定・成功基準・画面の記録から、リスクの兆しを決まった規則で見つける。AI は使わない。兆しごとに最初の一歩と、登録するときの中身が付く。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  async signs(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
  ): Promise<RiskSignOutput[]> {
    return this.getRiskSignsUseCase.execute({ userId: user.id, projectId });
  }

  @Post('fill')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '登録済みのリスクの空欄に AI が案を出す（保存はしない）',
    description: '起きやすさ・影響・対応のしかた・対応策・起きたときの動き・気づくサイン・担当のうち、いま空欄の項目だけを返す。1回20件まで。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 400, description: 'AI鍵が未設定' })
  async fill(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
  ): Promise<FillRisksOutput> {
    return this.fillRisksUseCase.execute({ userId: user.id, projectId });
  }

  @Post('suggest')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'リスクの候補を AI で洗い出す（登録はしない）',
    description:
      '背景・目的、制約、GAP、要求、未回答の確認事項、決定、タスク、関係者の懸念、ナレッジの文書を読み、登録済みと重ならない候補を根拠つきで返す。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 400, description: '記録がない / AI鍵が未設定' })
  async suggest(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
    @Body() dto: SuggestRisksDto,
  ): Promise<SuggestRisksOutput> {
    return this.suggestRisksUseCase.execute({
      userId: user.id,
      projectId,
      focus: dto.focus,
      count: dto.count,
      meetingOccurrenceId: dto.meetingOccurrenceId,
      meetingText: dto.meetingText,
    });
  }

  @Get()
  @ApiOperation({ summary: 'リスク一覧取得（プロジェクト内）' })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'プロジェクトが見つかりません' })
  async list(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
  ): Promise<RiskOutput[]> {
    return this.getRisksUseCase.execute({
      userId: user.id,
      projectId,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'リスク作成' })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 201, description: '作成成功' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'プロジェクトが見つかりません' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
    @Body() dto: CreateRiskDto,
  ): Promise<RiskOutput> {
    return this.createRiskUseCase.execute({
      userId: user.id,
      projectId,
      code: dto.code,
      type: dto.type,
      event: dto.event,
      causeCategory: dto.causeCategory,
      probability: dto.probability,
      impact: dto.impact,
      priority: dto.priority,
      countermeasure: dto.countermeasure,
      needsMtg: dto.needsMtg,
      mtgDate: dto.mtgDate,
      deadline: dto.deadline,
      owner: dto.owner,
      status: dto.status,
      note: dto.note,
      order: dto.order,
      categoryId: dto.categoryId,
      subProjectId: dto.subProjectId,
      ownerStakeholderId: dto.ownerStakeholderId,
      reviewMeetingId: dto.reviewMeetingId,
      probabilityScore: dto.probabilityScore,
      impactScore: dto.impactScore,
      riskType: dto.riskType,
      strategy: dto.strategy,
      responsePlan: dto.responsePlan,
      contingencyPlan: dto.contingencyPlan,
      trigger: dto.trigger,
      lifecycle: dto.lifecycle,
      signKey: dto.signKey,
    });
  }
}

@ApiTags('リスク・ボトルネック')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('risks')
export class RiskByIdController {
  constructor(
    private readonly updateRiskUseCase: UpdateRiskUseCase,
    private readonly deleteRiskUseCase: DeleteRiskUseCase,
    private readonly reviewRiskUseCase: ReviewRiskUseCase,
  ) {}

  @Post(':id/review')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'リスクの見直しを残す（変わらない・大きくなった・終わった）' })
  @ApiParam({ name: 'id', description: 'リスクID' })
  @ApiResponse({ status: 404, description: 'リスクが見つかりません' })
  async review(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: ReviewRiskDto,
  ): Promise<RiskOutput> {
    return this.reviewRiskUseCase.execute({ principal: user, id, result: dto.result });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'リスク更新' })
  @ApiParam({ name: 'id', description: 'リスクID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'リスクが見つかりません' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateRiskDto,
  ): Promise<RiskOutput> {
    return this.updateRiskUseCase.execute({
      userId: user.id,
      principal: user,
      id,
      code: dto.code,
      type: dto.type,
      event: dto.event,
      causeCategory: dto.causeCategory,
      probability: dto.probability,
      impact: dto.impact,
      priority: dto.priority,
      countermeasure: dto.countermeasure,
      needsMtg: dto.needsMtg,
      mtgDate: dto.mtgDate,
      deadline: dto.deadline,
      owner: dto.owner,
      status: dto.status,
      note: dto.note,
      order: dto.order,
      categoryId: dto.categoryId,
      subProjectId: dto.subProjectId,
      ownerStakeholderId: dto.ownerStakeholderId,
      reviewMeetingId: dto.reviewMeetingId,
      probabilityScore: dto.probabilityScore,
      impactScore: dto.impactScore,
      riskType: dto.riskType,
      strategy: dto.strategy,
      responsePlan: dto.responsePlan,
      contingencyPlan: dto.contingencyPlan,
      trigger: dto.trigger,
      lifecycle: dto.lifecycle,
      reviewedAt: dto.reviewedAt,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'リスク削除' })
  @ApiParam({ name: 'id', description: 'リスクID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'リスクが見つかりません' })
  async delete(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<{ success: boolean }> {
    await this.deleteRiskUseCase.execute({
      userId: user.id,
      principal: user,
      id,
    });
    return { success: true };
  }
}
