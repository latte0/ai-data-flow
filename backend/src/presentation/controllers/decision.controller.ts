import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DecisionStatus } from '@prisma/client';
import { DecisionService } from '../../infrastructure/services/decision.service';
import { ProjectAccessService } from '../../infrastructure/services/project-access.service';
import { CONFIDENCES } from '../../domain/services/record-provenance';
import { CurrentUser, CurrentUserPayload } from '../decorators/current-user.decorator';
import { ProjectScopedAccess } from '../decorators/project-scoped-access.decorator';
import { ProjectAccessGuard } from '../guards/project-access.guard';

// ========== DTO ==========

export class DecisionListQueryDto {
  @ApiPropertyOptional({ description: '状態（カンマ区切りで複数）: ACTIVE=有効 / SUPERSEDED=置き換え済み / TENTATIVE=仮', type: String })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',').map((v) => v.trim()).filter(Boolean) : value))
  @IsEnum(DecisionStatus, { each: true })
  status?: DecisionStatus[];

  @ApiPropertyOptional({ description: 'キーワード（題名・内容・理由・やめた案・決めた人を横断）' })
  @IsOptional() @IsString()
  q?: string;
}

/** 決定の記録の項目。作成では title か inquiryId のどちらかが要る。 */
export class DecisionBodyDto {
  @ApiPropertyOptional({ description: '決めたこと（作成時は必須。inquiryId を渡すときは省略できる）' })
  @IsOptional() @IsString() @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ description: '内容', nullable: true, type: String })
  @IsOptional() @IsString()
  detail?: string | null;

  @ApiPropertyOptional({ description: '理由', nullable: true, type: String })
  @IsOptional() @IsString()
  reason?: string | null;

  @ApiPropertyOptional({ description: 'やめた案と理由', nullable: true, type: String })
  @IsOptional() @IsString()
  rejected?: string | null;

  @ApiPropertyOptional({ description: '決めた人', nullable: true, type: String })
  @IsOptional() @IsString()
  decidedBy?: string | null;

  @ApiPropertyOptional({ description: '決めた日（YYYY-MM-DD）', nullable: true, type: String })
  @IsOptional() @IsString()
  decidedAt?: string | null;

  @ApiPropertyOptional({ description: '決めた実会議（議事録）の ID', nullable: true, type: String })
  @IsOptional() @IsString()
  meetingOccurrenceId?: string | null;

  @ApiPropertyOptional({ enum: DecisionStatus, description: 'ACTIVE=有効 / SUPERSEDED=置き換え済み / TENTATIVE=仮' })
  @IsOptional() @IsEnum(DecisionStatus)
  status?: DecisionStatus;

  @ApiPropertyOptional({ description: '前の決定の ID。指定すると、前の決定は自動で「置き換え済み」になる', nullable: true, type: String })
  @IsOptional() @IsString()
  supersedesId?: string | null;

  @ApiPropertyOptional({ description: 'もとになった確認事項の ID。作成時に渡すと、省略した項目を回答から埋める', nullable: true, type: String })
  @IsOptional() @IsString()
  inquiryId?: string | null;

  @ApiPropertyOptional({ description: '関係する要求の番号', type: [String] })
  @IsOptional() @IsArray() @IsString({ each: true })
  requirementCodes?: string[];

  @ApiPropertyOptional({ description: '関係する画面の番号', type: [String] })
  @IsOptional() @IsArray() @IsString({ each: true })
  screenCodes?: string[];

  @ApiPropertyOptional({ description: '取り込み元の番号（取り込みファイルでは ref）', nullable: true, type: String })
  @IsOptional() @IsString()
  externalRef?: string | null;

  @ApiPropertyOptional({ description: '出どころ { title: 資料名, date: 日付, place: 箇所 }', nullable: true, type: Object })
  @IsOptional()
  source?: unknown;

  @ApiPropertyOptional({ enum: CONFIDENCES, description: 'CONFIRMED=確認済み / HYPOTHESIS=仮説 / UNCONFIRMED=要確認', nullable: true })
  @IsOptional() @IsIn(CONFIDENCES)
  confidence?: string | null;

  @ApiPropertyOptional({ description: '並び順（省略すると最後）' })
  @IsOptional() @IsInt()
  order?: number;
}

export class BulkCreateDecisionsDto {
  @ApiProperty({ type: [DecisionBodyDto] })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200)
  @ValidateNested({ each: true }) @Type(() => DecisionBodyDto)
  items: DecisionBodyDto[];
}

// ========== Controllers ==========

@ApiTags('決定の記録')
@ApiBearerAuth()
@ProjectScopedAccess()
@UseGuards(ProjectAccessGuard)
@Controller('projects/:projectId/decisions')
export class DecisionController {
  constructor(private readonly decisions: DecisionService) {}

  @Get()
  @ApiOperation({ summary: '決定の記録の一覧（新しく決まった順）。状態・キーワードで絞れる' })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  list(@Param('projectId') projectId: string, @Query() query: DecisionListQueryDto) {
    return this.decisions.list(projectId, query);
  }

  @Post()
  @ApiOperation({ summary: '決定の記録を足す。inquiryId を渡すと、確認事項の回答から作る' })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  create(@Param('projectId') projectId: string, @Body() dto: DecisionBodyDto) {
    return this.decisions.create(projectId, dto);
  }

  @Post('bulk')
  @ApiOperation({ summary: '決定の記録をまとめて足す（議事録の決定事項から）。1 件でもだめなら 1 件も足さない' })
  @ApiParam({ name: 'projectId', description: 'プロジェクトID' })
  createMany(@Param('projectId') projectId: string, @Body() dto: BulkCreateDecisionsDto) {
    return this.decisions.createMany(projectId, dto.items);
  }
}

@ApiTags('決定の記録')
@ApiBearerAuth()
@Controller('decisions')
export class DecisionByIdController {
  constructor(
    private readonly decisions: DecisionService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  @Get(':id')
  @ApiOperation({ summary: '決定の記録 1 件（前の決定・次の決定つき）' })
  async get(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    const row = await this.decisions.get(id);
    await this.projectAccess.assertPrincipalAccess(user, row.projectId, 'view');
    return row;
  }

  @Patch(':id')
  @ApiOperation({ summary: '決定の記録を直す（送った項目だけ変わる）' })
  async update(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string, @Body() dto: DecisionBodyDto) {
    await this.assertEdit(user, id);
    return this.decisions.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '決定の記録を消す。最新の決定を消すと、前の決定が「有効」に戻る' })
  async remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string): Promise<void> {
    await this.assertEdit(user, id);
    await this.decisions.remove(id);
  }

  // user.id だけでなく user 全体を渡す（API キーは、キー自身の範囲で判定するため）。
  private async assertEdit(user: CurrentUserPayload, id: string): Promise<void> {
    const { projectId } = await this.decisions.get(id);
    await this.projectAccess.assertPrincipalAccess(user, projectId, 'edit');
  }
}
