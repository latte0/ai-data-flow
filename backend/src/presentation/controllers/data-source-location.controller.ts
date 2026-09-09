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
} from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, IsArray } from 'class-validator';
import {
  CreateDataSourceLocationUseCase,
  GetDataSourceLocationsUseCase,
  UpdateDataSourceLocationUseCase,
  DeleteDataSourceLocationUseCase,
  ApproveDataSourceLocationUseCase,
  DataSourceLocationOutput,
} from '../../application';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../decorators/current-user.decorator';
import { ProjectScopedAccess } from '../decorators/project-scoped-access.decorator';
import { ProjectAccessGuard } from '../guards/project-access.guard';

// ========== DTOs ==========

class CreateDataSourceLocationDto {
  @ApiProperty({ description: '置き場の名前', example: 'Box（社外共有）' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'カテゴリ（自由文字列。例: 共有ドライブ/個人マイドライブ/Chat）',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  category?: string | null;

  @ApiProperty({
    description: 'パス・URL（例: G:\\共有ドライブ\\... や Drive のリンク）',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  path?: string | null;

  @ApiProperty({ description: '中身の説明', required: false, nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty({
    description: '誰が見られるか（自由文字列。例: PJメンバー全員 / 永井のみ）',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  visibility?: string | null;

  @ApiProperty({
    description: '鮮度・注意点（自由文字列。例: 週次更新 / 実績ではなく計画値）',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  freshnessNote?: string | null;

  @ApiProperty({
    description: '元の情報リソースへのリンク（URL文字列の配列。複数可）',
    required: false,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sourceLinks?: string[];

  @ApiProperty({ description: '並び順', required: false })
  @IsOptional()
  @IsInt()
  order?: number;

  @ApiProperty({ description: '領域（サブプロジェクト）ID', required: false, nullable: true })
  @IsOptional()
  @IsString()
  subProjectId?: string | null;
}

class UpdateDataSourceLocationDto {
  @ApiProperty({ description: '置き場の名前', required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ description: 'カテゴリ', required: false, nullable: true })
  @IsOptional()
  @IsString()
  category?: string | null;

  @ApiProperty({ description: 'パス・URL', required: false, nullable: true })
  @IsOptional()
  @IsString()
  path?: string | null;

  @ApiProperty({ description: '中身の説明', required: false, nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty({ description: '誰が見られるか', required: false, nullable: true })
  @IsOptional()
  @IsString()
  visibility?: string | null;

  @ApiProperty({ description: '鮮度・注意点', required: false, nullable: true })
  @IsOptional()
  @IsString()
  freshnessNote?: string | null;

  @ApiProperty({
    description: '元の情報リソースへのリンク（URL文字列の配列。複数可。置き換え）',
    required: false,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sourceLinks?: string[];

  @ApiProperty({ description: '並び順', required: false })
  @IsOptional()
  @IsInt()
  order?: number;

  @ApiProperty({ description: '領域（サブプロジェクト）ID', required: false, nullable: true })
  @IsOptional()
  @IsString()
  subProjectId?: string | null;
}

@ApiTags('一次データ所在')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId/data-source-locations')
export class DataSourceLocationController {
  constructor(
    private readonly createDataSourceLocationUseCase: CreateDataSourceLocationUseCase,
    private readonly getDataSourceLocationsUseCase: GetDataSourceLocationsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'プロジェクトの一次データ所在一覧取得',
    description:
      'まだ構造化・取り込みされていない生データの置き場（Box・共有ドライブ・個人マイドライブ・' +
      'Chatスペース等）の登録簿。「実際に取り込む」ことは目的にせず、' +
      '「どこに何があり、誰が見られるか」を横断的に示す。ファイルを取り込みたい場合は別の ' +
      'ingestion-batches API（POST /projects/:projectId/ingestion-batches）を使う。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'プロジェクトが見つかりません' })
  async list(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
  ): Promise<DataSourceLocationOutput[]> {
    return this.getDataSourceLocationsUseCase.execute({
      userId: user.id,
      projectId,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '一次データ所在の登録',
    description:
      'sourceLinks に元の情報リソースへのリンク（URL）を複数渡せる。渡すたびに配列全体を置き換える。',
  })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  @ApiResponse({ status: 201, description: '作成成功' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: 'プロジェクトが見つかりません' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Param('projectId') projectId: string,
    @Body() dto: CreateDataSourceLocationDto,
  ): Promise<DataSourceLocationOutput> {
    return this.createDataSourceLocationUseCase.execute({
      userId: user.id,
      projectId,
      name: dto.name,
      category: dto.category,
      path: dto.path,
      description: dto.description,
      visibility: dto.visibility,
      freshnessNote: dto.freshnessNote,
      sourceLinks: dto.sourceLinks,
      order: dto.order,
      subProjectId: dto.subProjectId,
    });
  }
}

@ApiTags('一次データ所在')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('data-source-locations')
export class DataSourceLocationByIdController {
  constructor(
    private readonly updateDataSourceLocationUseCase: UpdateDataSourceLocationUseCase,
    private readonly deleteDataSourceLocationUseCase: DeleteDataSourceLocationUseCase,
    private readonly approveDataSourceLocationUseCase: ApproveDataSourceLocationUseCase,
  ) {}

  @Patch(':id')
  @ApiOperation({
    summary: '一次データ所在の更新',
    description: 'sourceLinks を渡すと配列全体を置き換える（差分追加ではない）。',
  })
  @ApiParam({ name: 'id', description: '一次データ所在ID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: '一次データ所在が見つかりません' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateDataSourceLocationDto,
  ): Promise<DataSourceLocationOutput> {
    return this.updateDataSourceLocationUseCase.execute({
      userId: user.id,
      principal: user,
      dataSourceLocationId: id,
      name: dto.name,
      category: dto.category,
      path: dto.path,
      description: dto.description,
      visibility: dto.visibility,
      freshnessNote: dto.freshnessNote,
      sourceLinks: dto.sourceLinks,
      order: dto.order,
      subProjectId: dto.subProjectId,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '一次データ所在の削除' })
  @ApiParam({ name: 'id', description: '一次データ所在ID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: '一次データ所在が見つかりません' })
  async delete(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<{ success: boolean }> {
    await this.deleteDataSourceLocationUseCase.execute({
      userId: user.id,
      principal: user,
      dataSourceLocationId: id,
    });
    return { success: true };
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '一次データ所在を承認する（人が内容を確認した記録を残す）',
    description:
      '承認日時と更新日時を同時刻にする。以後、内容が編集されると更新日時だけが進み、' +
      'approvalStatus が自動的に NEEDS_REAPPROVAL に変わる。人による操作を想定しており、' +
      'MCPツールとしては公開していない。',
  })
  @ApiParam({ name: 'id', description: '一次データ所在ID' })
  @ApiResponse({ status: 403, description: '権限がありません' })
  @ApiResponse({ status: 404, description: '一次データ所在が見つかりません' })
  async approve(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ): Promise<DataSourceLocationOutput> {
    return this.approveDataSourceLocationUseCase.execute({
      userId: user.id,
      principal: user,
      dataSourceLocationId: id,
      approvedByEmail: user.email,
    });
  }
}
