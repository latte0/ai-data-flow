type Params = Pick<URLSearchParams, 'get'>;

/** href が、いま開いているページ（またはその下の階層）を指しているか。クエリ付きは同じページだけ。 */
export function matchesNavHref(href: string, pathname: string, params: Params): boolean {
  const [base, query] = href.split('?');
  if (!query) {
    return pathname === base || (base !== '/dashboard' && pathname.startsWith(`${base}/`));
  }
  if (pathname !== base) return false;
  return Array.from(new URLSearchParams(query)).every(([k, v]) => params.get(k) === v);
}

/**
 * 同じメニューの中で選択中にする href。
 * 「RAG索引」と「プロンプト設定（RAG索引の下の階層）」のように両方が当てはまるときは、
 * いちばん細かく当てはまるものだけを選ぶ。
 */
export function activeNavHrefs(
  hrefs: string[],
  pathname: string,
  params: Params,
): string[] {
  const detail = (href: string) => {
    const [base, query = ''] = href.split('?');
    return base.length * 100 + Array.from(new URLSearchParams(query)).length;
  };
  const matched = hrefs.filter((h) => matchesNavHref(h, pathname, params));
  const best = Math.max(...matched.map(detail));
  return matched.filter((h) => detail(h) === best);
}
