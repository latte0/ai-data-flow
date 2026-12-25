import { ConflictException } from '@nestjs/common';
import { UpdateKnowledgeNodeUseCase } from './update-knowledge-node.use-case';

describe('UpdateKnowledgeNodeUseCase', () => {
  it('同じ種類・同じ名前のノードがあるときは、理由の分かるメッセージで 409 を返す', async () => {
    const node = { projectId: 'p1', label: '受注管理', update: jest.fn() };
    const useCase = new UpdateKnowledgeNodeUseCase(
      { findNodeById: async () => node, saveNode: jest.fn().mockRejectedValue({ code: 'P2002' }) } as any,
      { assertPrincipalAccess: jest.fn() } as any,
    );
    const run = useCase.execute({ userId: 'u', principal: { id: 'u' }, id: 'n1', label: '受注管理' } as any);
    await expect(run).rejects.toBeInstanceOf(ConflictException);
    await expect(run).rejects.toThrow('「受注管理」が既にあります');
  });
});
