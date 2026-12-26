/** 検索語が見つかった章。 */
export interface SectionMatch {
  /** 見つかった行（1 始まり）。画面では #L<行> で開く */
  line: number;
  /** その行が属する見出し。見出しより前なら null */
  heading: string | null;
  /** 見つかった行の、検索語のまわりの文 */
  snippet: string;
}

const HEADING = /^ {0,3}#{1,6}(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const SNIPPET_RADIUS = 60;

/** Markdown の記号を外して、読める文にする。 */
function plain(line: string): string {
  // 見出しの「1. 受付」の番号は残し、箇条書きの記号だけを外す
  const body = HEADING.test(line)
    ? line.replace(HEADING, '$1')
    : line.replace(/^\s*(?:[-*+]|\d+[.)]|>)\s+/, '');
  return body
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*\||\|\s*$/g, '')
    .replace(/\s*\|\s*/g, ' / ')
    .trim();
}

function around(text: string, needle: string): string {
  const at = text.toLowerCase().indexOf(needle);
  const from = Math.max(0, at - SNIPPET_RADIUS);
  const to = Math.min(text.length, Math.max(at, 0) + needle.length + SNIPPET_RADIUS);
  return `${from > 0 ? '…' : ''}${text.slice(from, to)}${to < text.length ? '…' : ''}`;
}

/** 検索の言葉を、空白（全角も）で区切る。 */
export function searchTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/** 検索語（空白で区切ったどれか）のある章を、文書の上から順に返す（1 章につき最初の 1 か所）。 */
export function findSectionMatches(markdown: string, query: string, limit = 5): SectionMatch[] {
  const needles = searchTerms(query);
  const out: SectionMatch[] = [];
  if (needles.length === 0) return out;

  let heading: string | null = null;
  let fence: string | null = null;
  let found = false; // 今の章で、もう見つけたか
  const lines = markdown.split(/\r\n|\r|\n/);
  for (let i = 0; i < lines.length && out.length < limit; i++) {
    const line = lines[i];
    const mark = FENCE.exec(line)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
    } else if (mark) {
      fence = mark;
    } else if (HEADING.test(line)) {
      heading = plain(line);
      found = false;
    }
    if (found) continue;
    const lower = line.toLowerCase();
    const needle = needles.find((n) => lower.includes(n));
    if (!needle) continue;
    found = true;
    out.push({ line: i + 1, heading, snippet: around(plain(line), needle) });
  }
  return out;
}
