/**
 * キーごとに非同期処理を順番に実行するキューを作る。
 *
 * 同じ行への保存（欄外クリックの保存 → すぐ別ボタンの保存）が並行して走ると、
 * 後から届いた方が前の変更を古い値で上書きし得る。行 id をキーにして直列化する。
 * 別のキー同士は待ち合わせない。前の処理が失敗しても次の処理は実行する。
 */
export function createKeyedQueue() {
  const tails = new Map<string, Promise<unknown>>();
  return function run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const prev = tails.get(key) ?? Promise.resolve();
    const current = prev.then(task, task);
    // 待ち行列側では失敗を握りつぶす（失敗は呼び出し元の Promise で受け取る）
    const tail = current.catch(() => undefined).then(() => {
      if (tails.get(key) === tail) tails.delete(key);
    });
    tails.set(key, tail);
    return current;
  };
}
