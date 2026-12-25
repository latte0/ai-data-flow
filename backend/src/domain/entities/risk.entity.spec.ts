import { Risk } from './risk.entity';

const refs = { categoryId: '', subProjectId: '', ownerStakeholderId: '', reviewMeetingId: '' };
const cleared = { categoryId: null, subProjectId: null, ownerStakeholderId: null, reviewMeetingId: null };

describe('Risk の参照 ID', () => {
  it('空文字は未設定として扱う（そのまま保存すると外部キー違反になる）', () => {
    const risk = Risk.create({ projectId: 'p1', ...refs }, 'r1');
    expect(risk).toMatchObject(cleared);

    risk.update({ categoryId: 'c1', subProjectId: 'sp1', ownerStakeholderId: 's1', reviewMeetingId: 'm1' });
    risk.update(refs);
    expect(risk).toMatchObject(cleared);
  });
});
