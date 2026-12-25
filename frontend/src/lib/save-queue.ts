/**
 * 保存を相手（key）ごとに 1 つずつ順に送る。
 * 「まるごと置き換え」の保存を続けて送ると、先の保存が後から届いて新しい選択を消すことがあるため。
 */
export function createSaveQueue() {
  const last = new Map<string, Promise<unknown>>();
  return (key: string, save: () => Promise<void>): Promise<void> => {
    const run = (last.get(key) ?? Promise.resolve()).then(save);
    last.set(
      key,
      run.catch(() => undefined),
    );
    return run;
  };
}
