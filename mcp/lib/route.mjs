/**
 * "PATCH /constraints/:id" の :xxx を引数で埋めて [method, path] にする。
 * ID に / や .. が入っていても、別のルートには届かないようにする。
 * names には、足りないときのエラーに添える引数の意味を書く（例: { parentId: 'テーブルID' }）。
 */
export function fillRoute(route, args, names = {}) {
  const [method, template] = route.split(' ');
  const path = template.replace(/:(\w+)/g, (_, name) => {
    const value = args[name];
    if (!value) throw new Error(`この種類には ${name}${names[name] ? `（${names[name]}）` : ''} が必要です`);
    if (/^\.+$/.test(value)) throw new Error(`${name} の形が正しくありません: ${value}`);
    return encodeURIComponent(value);
  });
  return [method, path];
}
