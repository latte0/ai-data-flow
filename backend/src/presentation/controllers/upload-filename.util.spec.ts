import { decodeUploadFilename } from './upload-filename.util';

/** multer（busboy）がマルチパートのファイル名を latin1 として読んだ状態を作る。 */
const asLatin1 = (name: string) => Buffer.from(name, 'utf8').toString('latin1');

describe('decodeUploadFilename', () => {
  it('latin1 として読まれた日本語のファイル名を元に戻す', () => {
    expect(decodeUploadFilename(asLatin1('議事録 2026年.pdf'))).toBe('議事録 2026年.pdf');
  });

  it.each(['report.pdf', '議事録.pdf', 'café.pdf'])('正しく読めている名前「%s」は変えない', (name) => {
    expect(decodeUploadFilename(name)).toBe(name);
  });
});
