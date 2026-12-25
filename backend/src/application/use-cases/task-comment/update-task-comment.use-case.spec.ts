import { ForbiddenError, TaskComment } from '../../../domain';
import { UpdateTaskCommentUseCase } from './update-task-comment.use-case';

function setup() {
  const comment = TaskComment.create({ taskId: 't1', authorUserId: 'author', body: '元の文' }, 'c1');
  const save = jest.fn(async () => undefined);
  const useCase = new UpdateTaskCommentUseCase(
    { findById: async () => comment, save } as any,
    { findById: async () => ({ id: 't1', projectId: 'p1' }) } as any,
    { assertPrincipalAccess: async () => undefined } as any,
  );
  const edit = (userId: string) =>
    useCase.execute({ userId, principal: { id: userId } as any, commentId: 'c1', body: '書き換え' });
  return { comment, save, edit };
}

describe('UpdateTaskCommentUseCase', () => {
  it('投稿した本人は編集できる', async () => {
    const { comment, edit } = setup();
    await edit('author');
    expect(comment.body).toBe('書き換え');
  });

  it('ほかの人の文は、編集権限があっても書き換えられない', async () => {
    const { comment, save, edit } = setup();
    await expect(edit('someone')).rejects.toThrow(new ForbiddenError('コメントを編集できるのは、投稿した本人だけです'));
    expect(comment.body).toBe('元の文');
    expect(save).not.toHaveBeenCalled();
  });
});
