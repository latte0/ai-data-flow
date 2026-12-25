import { User } from './user.entity';
import { ValidationError } from '../errors';

describe('User.changeAvatarUrl', () => {
  const make = () =>
    User.reconstruct({
      id: 'u1', email: 'a@b.co', password: 'h', name: null, avatarUrl: null,
      createdAt: new Date(0), updatedAt: new Date(0),
    });

  it('画面が縮小して送る画像（data URL）は500文字を超えても保存できる', () => {
    const user = make();
    const dataUrl = `data:image/jpeg;base64,${'A'.repeat(12_000)}`;
    user.changeAvatarUrl(dataUrl);
    expect(user.avatarUrl).toBe(dataUrl);
  });

  it('大きすぎる data URL と、500文字を超える通常のURLは拒否する', () => {
    expect(() => make().changeAvatarUrl(`data:image/jpeg;base64,${'A'.repeat(300_000)}`)).toThrow(ValidationError);
    expect(() => make().changeAvatarUrl(`https://example.com/${'a'.repeat(500)}`)).toThrow(ValidationError);
    expect(() => make().changeAvatarUrl(`data:text/html;base64,${'A'.repeat(600)}`)).toThrow(ValidationError);
  });
});
