import { EntityNotFoundError } from '../../domain';
import { CreateInformationTypeUseCase } from './information-type/create-information-type.use-case';
import { UpdateInformationTypeUseCase } from './information-type/update-information-type.use-case';
import { CreateSystemUseCase } from './system/create-system.use-case';
import { UpdateSystemUseCase } from './system/update-system.use-case';
import { CreateDataSourceLocationUseCase } from './data-source-location/create-data-source-location.use-case';
import { UpdateDataSourceLocationUseCase } from './data-source-location/update-data-source-location.use-case';
import { CreateGlossaryTermUseCase } from './glossary-term/create-glossary-term.use-case';
import { UpdateGlossaryTermUseCase } from './glossary-term/update-glossary-term.use-case';
import { CreateProductUseCase } from './product/create-product.use-case';
import { UpdateProductUseCase } from './product/update-product.use-case';

const CASES: Array<[string, new (...args: any[]) => { execute(input: any): Promise<unknown> }, string]> = [
  ['情報種別の作成', CreateInformationTypeUseCase, 'subProjectId'],
  ['情報種別の更新', UpdateInformationTypeUseCase, 'subProjectId'],
  ['システムの作成', CreateSystemUseCase, 'subProjectId'],
  ['システムの更新', UpdateSystemUseCase, 'subProjectId'],
  ['一次データ所在の作成', CreateDataSourceLocationUseCase, 'subProjectId'],
  ['一次データ所在の更新', UpdateDataSourceLocationUseCase, 'subProjectId'],
  ['用語の作成', CreateGlossaryTermUseCase, 'subProjectId'],
  ['用語の更新', UpdateGlossaryTermUseCase, 'subProjectId'],
  ['商品の作成', CreateProductUseCase, 'supplierId'],
  ['商品の更新', UpdateProductUseCase, 'supplierId'],
];

describe('マスタの紐づけ先', () => {
  it.each(CASES)('%s: 別プロジェクトの行には紐づけられない', async (_name, UseCase, key) => {
    const write = jest.fn();
    const repo = {
      generateId: () => 'id',
      findById: async () => ({ id: 'id', projectId: 'p', update: write }),
      save: write,
      create: write,
      update: write,
    };
    const projects = { findById: async () => ({ organizationId: 'o' }) };
    const orgs = { isMember: async () => true };
    const access = { assertPrincipalAccess: async () => undefined };
    const none = { findMany: jest.fn().mockResolvedValue([]) };
    const prisma = { subProject: none, supplier: none };
    const deps = _name.endsWith('更新') ? [repo, projects, orgs, access, prisma] : [repo, projects, orgs, prisma];

    await expect(
      new UseCase(...deps).execute({ userId: 'u', projectId: 'p', name: 'x', [key]: 'other' }),
    ).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(none.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { projectId: 'p', id: { in: ['other'] } } }),
    );
    expect(write).not.toHaveBeenCalled();
  });
});
