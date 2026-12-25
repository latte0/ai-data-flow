import { GetOrganizationsUseCase } from './get-organizations.use-case';
import { Organization } from '../../../domain';

describe('GetOrganizationsUseCase', () => {
  it('一覧に稼働状態を含める（画面の「停止中」表示に使う）', async () => {
    const base = { slug: 'a-co', description: null, createdAt: new Date(0), updatedAt: new Date(0) };
    const repo = {
      findByUserId: jest.fn().mockResolvedValue([
        Organization.reconstruct({ ...base, id: 'o1', name: 'A社', status: 'suspended' }),
        Organization.reconstruct({ ...base, id: 'o2', name: 'B社', status: 'active' }),
      ]),
    } as any;
    const out = await new GetOrganizationsUseCase(repo).execute({ userId: 'u1' });
    expect(out.map((o) => o.status)).toEqual(['suspended', 'active']);
  });
});
