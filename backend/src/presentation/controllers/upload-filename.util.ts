/**
 * アップロードされたファイル名（multer の originalname）を UTF-8 に直す。
 * ブラウザは UTF-8 のまま送るが、multer は latin1 として読むため日本語が文字化けする。
 * latin1 の範囲に収まり、UTF-8 として正しく読める場合だけ直し、それ以外は元のまま返す。
 */
export function decodeUploadFilename(name: string): string {
  if (/[^\u0000-\u00ff]/.test(name)) return name;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(name, 'latin1'));
  } catch {
    return name;
  }
}
