/**
 * 読み込んだときの列の値を覚えておき、保存時に「変わった列だけ」を取り出す。
 *
 * 全列を書き戻すと、同じ行への並行した保存（例: 欄外クリックの自動保存と
 * 「解決」ボタン）で、後から書いた方が読み込み時の古い値で他方の変更を消してしまう。
 */
export class ChangeTracker<E extends object, C extends object> {
  private readonly snapshots = new WeakMap<E, C>();

  /** 読み込み直後・保存直後の列の値を記録する。 */
  loaded(entity: E, columns: C): void {
    this.snapshots.set(entity, columns);
  }

  /** 記録時から変わった列。記録が無い（新規作成した）エンティティは null。 */
  changed(entity: E, current: C): Partial<C> | null {
    const before = this.snapshots.get(entity);
    if (!before) return null;
    const out: Partial<C> = {};
    for (const key of Object.keys(current) as Array<keyof C>) {
      // JSON 列（metadata 等）は参照ではなく中身で比べる
      if (JSON.stringify(before[key]) !== JSON.stringify(current[key])) {
        out[key] = current[key];
      }
    }
    return out;
  }
}
