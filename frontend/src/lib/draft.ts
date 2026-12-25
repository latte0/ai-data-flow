/**
 * 保存済みの値が prevSaved から nextSaved に変わったときの、入力欄の下書き。
 * 手を付けていなければ新しい値に追従し、入力中なら入力した内容を残す。
 */
export function rebaseDraft(draft: string, prevSaved: string, nextSaved: string): string {
  return draft === prevSaved ? nextSaved : draft;
}
