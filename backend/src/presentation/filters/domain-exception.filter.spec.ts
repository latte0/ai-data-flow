import {
  EntityAlreadyExistsError,
  EntityNotFoundError,
  ForbiddenError,
  ValidationError,
} from '../../domain';
import { DomainExceptionFilter } from './domain-exception.filter';

function respond(error: Error) {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) };
  new DomainExceptionFilter().catch(error as never, host as never);
  return { status: (status.mock.calls[0] as unknown[])[0], body: json.mock.calls[0][0] };
}

describe('DomainExceptionFilter の日本語メッセージ', () => {
  it.each([
    [new EntityNotFoundError('BusinessFlow', 'f1'), 404, '業務フローが見つかりません（ID: f1）'],
    [new EntityNotFoundError('SomethingNew', 'x1'), 404, 'データが見つかりません（ID: x1）'],
    [
      new EntityAlreadyExistsError('Project', 'slug', 'dx'),
      409,
      '同じ内容のプロジェクトがすでに登録されています（dx）',
    ],
    [
      new ForbiddenError('You are not a member of this organization'),
      403,
      'このプロジェクトの会社に所属していないため、操作できません',
    ],
    [
      new ForbiddenError('You do not have access to this project'),
      403,
      'このプロジェクトを操作する権限がありません',
    ],
    [new ValidationError('期限が正しくありません'), 400, '期限が正しくありません'],
  ])('%s', (error, status, message) => {
    expect(respond(error)).toMatchObject({ status, body: { statusCode: status, message } });
  });
});
