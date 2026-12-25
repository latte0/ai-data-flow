import { AddDfdNodeUseCase } from './dfd-node.use-cases';
import { AddDfdFlowUseCase, UpdateDfdFlowUseCase } from './dfd-flow.use-cases';
import { DfdFlow, EntityNotFoundError } from '../../../domain';

/** 指定した id だけが同じプロジェクトにある、とみなす Prisma モック */
const prismaWith = (...ids: string[]) => {
  const model = { findMany: async ({ where }: any) => where.id.in.filter((id: string) => ids.includes(id)).map((id: string) => ({ id })) };
  return { businessFlow: model, flowNode: model, informationType: model } as any;
};
const principal = { id: 'u' } as any;

function setup(prisma: any) {
  const flow = DfdFlow.create(
    { diagramId: 'd', sourceNodeId: 'a', targetNodeId: 'b', dataItem: 'x', order: 0 } as any,
    'f',
  );
  const repo = {
    generateId: () => 'new',
    findDiagramById: async () => ({ id: 'd', projectId: 'p' }),
    findNodeById: async (id: string) => ({ a: { diagramId: 'd' }, b: { diagramId: 'd' }, z: { diagramId: 'other' } })[id] ?? null,
    findFlowById: async () => flow,
    saveNode: jest.fn(),
    saveFlow: jest.fn(),
  } as any;
  const projects = { findById: async () => ({ organizationId: 'o' }) } as any;
  const orgs = { isMember: async () => true } as any;
  const access = { assertPrincipalAccess: async () => undefined } as any;
  return {
    repo,
    addNode: new AddDfdNodeUseCase(repo, {} as any, projects, orgs, access, prisma),
    addFlow: new AddDfdFlowUseCase(repo, projects, orgs, access, prisma),
    updateFlow: new UpdateDfdFlowUseCase(repo, projects, orgs, access, prisma),
  };
}
const base = { userId: 'u', principal };

describe('DFD の参照先', () => {
  it('別プロジェクトの業務フロー・ノードを参照する機能ノードは作れない', async () => {
    const { repo, addNode } = setup(prismaWith('flow-ok'));
    const node = { ...base, diagramId: 'd', kind: 'FUNCTION' as const, label: 'x' };
    await expect(addNode.execute({ ...node, refFlowId: 'flow-ng' })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(addNode.execute({ ...node, refNodeId: 'node-ng' })).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(repo.saveNode).not.toHaveBeenCalled();
    await addNode.execute({ ...node, refFlowId: 'flow-ok' });
    expect(repo.saveNode).toHaveBeenCalledTimes(1);
  });

  it('別プロジェクトの情報種別は紐づけられない', async () => {
    const { repo, addFlow, updateFlow } = setup(prismaWith());
    await expect(
      addFlow.execute({ ...base, diagramId: 'd', sourceNodeId: 'a', targetNodeId: 'b', informationTypeId: 'ng' }),
    ).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(updateFlow.execute({ ...base, id: 'f', informationTypeId: 'ng' })).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(repo.saveFlow).not.toHaveBeenCalled();
  });

  it('矢印の端を別の図のノードへ付け替えられない', async () => {
    const { repo, updateFlow } = setup(prismaWith());
    await expect(updateFlow.execute({ ...base, id: 'f', targetNodeId: 'z' })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(updateFlow.execute({ ...base, id: 'f', sourceNodeId: 'gone' })).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(repo.saveFlow).not.toHaveBeenCalled();
    await updateFlow.execute({ ...base, id: 'f', sourceNodeId: 'b', targetNodeId: 'a', informationTypeId: null });
    expect(repo.saveFlow).toHaveBeenCalledTimes(1);
  });
});
