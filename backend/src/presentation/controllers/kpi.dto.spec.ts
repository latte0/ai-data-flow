import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateKpiDto, UpdateKpiDto } from './kpi.controller';

describe('KPI の入力', () => {
  const check = (Dto: typeof CreateKpiDto | typeof UpdateKpiDto, body: object) => {
    const dto = plainToInstance(Dto as typeof CreateKpiDto, body);
    return { errors: validateSync(dto).length, category: dto.category };
  };

  it.each([
    ['登録', CreateKpiDto],
    ['更新', UpdateKpiDto],
  ])('%s: 区分が空文字なら、指定なしとして受け付ける', (_name, Dto) => {
    expect(check(Dto, { name: '発注の工数', category: '' })).toEqual({ errors: 0, category: undefined });
    expect(check(Dto, { name: '発注の工数' })).toEqual({ errors: 0, category: undefined });
  });

  it('決まった区分は通し、知らない区分は断る', () => {
    expect(check(CreateKpiDto, { name: 'a', category: 'AI_QUALITY' })).toEqual({ errors: 0, category: 'AI_QUALITY' });
    expect(check(CreateKpiDto, { name: 'a', category: '工数' }).errors).toBe(1);
  });
});
