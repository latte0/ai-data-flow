import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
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
  ApiQuery,
  ApiProperty,
} from '@nestjs/swagger';
import { IsString, IsOptional, IsDateString, IsArray } from 'class-validator';
import {
  CreateDailyDigestUseCase,
  GetDailyDigestsUseCase,
  UpdateDailyDigestUseCase,
  DeleteDailyDigestUseCase,
  ApproveDailyDigestUseCase,
  DailyDigestOutput,
} from '../../application';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../decorators/current-user.decorator';
import { ProjectScopedAccess } from '../decorators/project-scoped-access.decorator';
import { ProjectAccessGuard } from '../guards/project-access.guard';

/** ISO 文字列 (YYYY-MM-DD or full ISO) を Date に変換。空/未指定はそのまま返す。 */
function toDate(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return new Date(value);
}

// ========== DTOs ==========

class CreateDailyDigestDto {
  @ApiProperty({
    description: '対象日（ISO文字列。1プロジェクト1日1件）',
    example: '2026-09-08',
  })
  @IsDateString()
  date: string;

  @ApiProperty({ description: 'タイトル', required: false, nullable: true })
  @IsOptional()
  @IsString()
  title?: string | null;

  @ApiProperty({ description: 'ダイジェスト本文（要約）', example: '本日の主な動き…' })
  @IsString()
  content: string;

  @ApiProperty({
    description: '出典メモ（例: Chat 5スペース・Drive更新・メール）',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  sources?: string | null;

  @ApiProperty({
    description: '元の情報リソースへのリンク（URL文字列の配列。複数可）',
    required: false,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sourceLinks?: string[];
}

class UpdateDailyDigestDto {
  @ApiProperty({ description: 'タイトル', required: false, nullable: true })
  @IsOptional()
  @IsString()
  title?: string | null;

  @ApiProperty({ description: 'ダイジェスト本文（要約）', required: false })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiProperty({ description: '出典メモ', required: false, nullable: true })
  @IsOptional()
  @IsString()
  sources?: string | null;

  @ApiProperty({
    description: '元の情報リソースへのリンク（URL文字列の配列。複数可。置き換え）',
    required: false,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sourceLinks?: string[];
}

@ApiTags('日次ダイジェスト')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId/daily-digests')
export class DailyDigestController {
  constructor(
    private readonly createDailyDigestUseCase: CreateDailyDigestUseCase,
    private readonly getDailyDigestsUseCase: GetDailyDigestsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'プロジェクトの日次ダイジェスト一覧取得（日付の新しい順）',
    description:
      'Chat/メール/Drive更新などの生ログを、その日の要約として1件保存する置き場。' +
      '要約自体はエージェント（呼び出し側）が作る。brain-proは置き場と横断検索・権限を担う。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiQuery({ name: 'fromDate', required: false, description: '絞り込み開始日（ISO文字列）' })
  @ApiQuery({ name: 'toDate', required: false, description: '絞り込み終了日（ISO文字列）' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'プロジェクトが見つかりません' })
  async list(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
    @Query('fromDate') fromDateStr?: string,
    @Query('toDate') toDateStr?: string,
  ): Promise<DailyDigestOutput[]> {
    return this.getDailyDigestsUseCase.execute({
      userId: user.id,
      projectId,
      fromDate: toDate(fromDateStr) ?? undefined,
      toDate: toDate(toDateStr) ?? undefined,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '日次ダイジェストの作成',
    description:
      'projectId + date で一意。同じ日の分が既にある場合は409を返すので、' +
      'daily-digests 一覧で既存分を確認してから更新（PATCH /daily-digests/:id）を使うこと。' +
      'sourceLinks に元の情報リソースへのリンク（URL）を複数渡せる。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 201, description: '作成成功' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'プロジェクトが見つかりません' })
  @ApiResponse({ status: 409, description: 'その日の分は既に存在します（更新を使ってください）' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
    @Body() dto: CreateDailyDigestDto,
  ): Promise<DailyDigestOutput> {
    return this.createDailyDigestUseCase.execute({
      userId: user.id,
      projectId,
      date: new Date(dto.date),
      title: dto.title,
      content: dto.content,
      sources: dto.sources,
      sourceLinks: dto.sourceLinks,
    });
  }
}

@ApiTags('日次ダイジェスト')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('daily-digests')
export class DailyDigestByIdController {
  constructor(
    private readonly updateDailyDigestUseCase: UpdateDailyDigestUseCase,
    private readonly deleteDailyDigestUseCase: DeleteDailyDigestUseCase,
    private readonly approveDailyDigestUseCase: ApproveDailyDigestUseCase,
  ) {}

  @Patch(':id')
  @ApiOperation({
    summary: '日次ダイジェストの更新',
    description: 'sourceLinks を渡すと配列全体を置き換える（差分追加ではない）。',
  })
  @ApiParam({ name: 'id', description: '日次ダイジェストID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: '日次ダイジェストが見つかりません' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateDailyDigestDto,
  ): Promise<DailyDigestOutput> {
    return this.updateDailyDigestUseCase.execute({
      userId: user.id,
      principal: user,
      dailyDigestId: id,
      title: dto.title,
      content: dto.content,
      sources: dto.sources,
      sourceLinks: dto.sourceLinks,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '日次ダイジェストの削除' })
  @ApiParam({ name: 'id', description: '日次ダイジェストID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: '日次ダイジェストが見つかりません' })
  async delete(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<{ success: boolean }> {
    await this.deleteDailyDigestUseCase.execute({
      userId: user.id,
      principal: user,
      dailyDigestId: id,
    });
    return { success: true };
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '日次ダイジェストを承認する（人が内容を確認した記録を残す）',
    description:
      '承認日時と更新日時を同時刻にする。以後、内容が編集されると更新日時だけが進み、' +
      'approvalStatus が自動的に NEEDS_REAPPROVAL に変わる。人による操作を想定しており、' +
      'MCPツールとしては公開していない。',
  })
  @ApiParam({ name: 'id', description: '日次ダイジェストID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: '日次ダイジェストが見つかりません' })
  async approve(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<DailyDigestOutput> {
    return this.approveDailyDigestUseCase.execute({
      userId: user.id,
      principal: user,
      dailyDigestId: id,
      approvedByEmail: user.email,
    });
  }
}
