/**
 * Mermaid flowchart の構文解析と書き出し（純粋関数）。
 *
 * 以前は Mermaid をすべて LLM に読ませていたため、矢印の向き・本数が原文と食い違うことがあった。
 * 矢印は構文で一意に決まるので、ここで機械的に読む。読めない構文があれば null を返し、
 * 呼び出し側が LLM 解析へフォールバックする（中途半端な取り込みはしない）。
 */

export interface FlowchartRole {
  name: string;
  type?: string;
}
export interface FlowchartNode {
  key: string;
  label?: string;
  type?: string;
  roleName?: string;
}
export interface FlowchartEdge {
  sourceKey: string;
  targetKey: string;
  label?: string;
}
export interface ParsedFlowchart {
  roles: FlowchartRole[];
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
}

/** [開き, 閉じ, 種別]。長い開き括弧を先に試す。種別 null は丸ノード（開始/終了を後で判定）。 */
const SHAPES: Array<[string, string, string | null]> = [
  ['(((', ')))', null],
  ['((', '))', null],
  ['([', '])', null],
  ['[(', ')]', 'DATA_STORE'],
  ['[[', ']]', 'SYSTEM_INTEGRATION'],
  ['[/', '/]', 'MANUAL_OPERATION'],
  ['[/', '\\]', 'MANUAL_OPERATION'],
  ['[\\', '\\]', 'MANUAL_OPERATION'],
  ['[\\', '/]', 'MANUAL_OPERATION'],
  ['{{', '}}', 'PROCESS'],
  ['[', ']', 'PROCESS'],
  ['(', ')', 'PROCESS'],
  ['{', '}', 'DECISION'],
  ['>', ']', 'PROCESS'],
];

const IGNORED = /^(classDef|class|style|linkStyle|click|direction|accTitle|accDescr)\b/;
// id の途中のハイフンは許すが、矢印（-- / -.）の始まりとは取り違えない。
const NODE_ID = /^(?:[\p{L}\p{N}_]|-(?=[\p{L}\p{N}_]))+/u;
const LINK_PLAIN = /^(<)?(?:-{2,}|={2,}|-\.+-)(?:([>])|([xo])(?=\s))?/;
const LINK_WITH_TEXT = /^(<)?(?:--|==|-\.)\s*([^\s>=\-.|][^|]*?)\s*(?:-{2,}|={2,}|\.+-)(?:([>])|([xo])(?=\s))?/;

const isStartLabel = (s: string) => /^(開始|スタート|start|begin)$/i.test(s.trim());
const isEndLabel = (s: string) => /^(終了|完了|エンド|end|stop|finish)$/i.test(s.trim());

const NAMED_CHARS: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>' };

function cleanLabel(raw: string): string {
  let s = raw.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) s = s.slice(1, -1);
  return s
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\\n/g, ' ')
    .replace(/\\"/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[#&](?:(quot|amp|lt|gt)|#?(\d{1,6}));/g, (raw, name?: string, code?: string) =>
      name ? NAMED_CHARS[name] : Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : raw,
    )
    .trim();
}

/** 改行と `;` で文に分ける。引用符・括弧の内側の `;`（&quot; 等）では切らない。 */
function splitStatements(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    let quoted = false;
    let depth = 0;
    let current = '';
    for (const ch of line.replace(/%%.*$/, '')) {
      if (ch === '"') quoted = !quoted;
      if (!quoted && '[({'.includes(ch)) depth++;
      if (!quoted && '])}'.includes(ch)) depth = Math.max(0, depth - 1);
      if (ch === ';' && !quoted && depth === 0) {
        out.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

/** `from` 以降で、引用符の外にある `close` の位置。 */
function findClose(s: string, from: number, close: string): number {
  let quoted = false;
  for (let i = from; i < s.length; i++) {
    if (s[i] === '"' && s[i - 1] !== '\\') quoted = !quoted;
    if (!quoted && s.startsWith(close, i)) return i;
  }
  return -1;
}

export function parseMermaidFlowchart(text: string): ParsedFlowchart | null {
  // front matter（--- … ---）とコードフェンスを外す。
  const body = text
    .trim()
    .replace(/^```(?:mermaid)?\s*|\s*```$/g, '')
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const statements = splitStatements(body);
  if (!/^(flowchart|graph)\b/.test(statements[0] ?? '')) return null;

  const roles: FlowchartRole[] = [];
  const nodes = new Map<string, FlowchartNode & { round?: boolean }>();
  const edges: FlowchartEdge[] = [];
  const lanes: string[] = [];

  const touch = (key: string) => {
    let node = nodes.get(key);
    if (!node) {
      node = { key, label: key, type: 'PROCESS' };
      nodes.set(key, node);
    }
    if (!node.roleName && lanes.length > 0) node.roleName = lanes[lanes.length - 1];
    return node;
  };

  /** 1 ノード（id + 形 + :::class）を読み、残りの文字列を返す。 */
  const readNode = (s: string): { key: string; rest: string } | null => {
    const m = NODE_ID.exec(s);
    if (!m) return null;
    const key = m[0];
    let rest = s.slice(key.length);
    const node = touch(key);
    if (rest.startsWith('@{')) return null; // 新しい shape 構文は未対応
    let opened = false;
    for (const [open, close, type] of SHAPES) {
      if (!rest.startsWith(open)) continue;
      opened = true;
      const end = findClose(rest, open.length, close);
      if (end < 0) continue;
      node.label = cleanLabel(rest.slice(open.length, end)) || key;
      node.round = type === null;
      node.type = type ?? 'PROCESS';
      rest = rest.slice(end + close.length);
      opened = false;
      break;
    }
    if (opened) return null;
    return { key, rest: rest.replace(/^:::[\w-]+/, '').trimStart() };
  };

  const readGroup = (s: string): { keys: string[]; rest: string } | null => {
    const keys: string[] = [];
    let rest = s;
    for (;;) {
      const r = readNode(rest);
      if (!r) return null;
      keys.push(r.key);
      rest = r.rest;
      if (!rest.startsWith('&')) return { keys, rest };
      rest = rest.slice(1).trimStart();
    }
  };

  const readLink = (s: string): { back: boolean; forward: boolean; label?: string; rest: string } | null => {
    let label: string | undefined;
    let m = LINK_WITH_TEXT.exec(s);
    let back: boolean;
    let head: boolean;
    if (m) {
      back = !!m[1];
      label = cleanLabel(m[2]);
      head = !!(m[3] || m[4]);
    } else {
      m = LINK_PLAIN.exec(s);
      if (!m) return null;
      back = !!m[1];
      head = !!(m[2] || m[3]);
    }
    let rest = s.slice(m[0].length).trimStart();
    const piped = /^\|([^|]*)\|/.exec(rest);
    if (piped) {
      label = cleanLabel(piped[1]);
      rest = rest.slice(piped[0].length).trimStart();
    }
    // 矢じりの無い線（---）は書かれた順を向きとみなす。左だけに矢じりがあれば逆向き。
    return { back, forward: head || !back, label: label || undefined, rest };
  };

  for (const st of statements.slice(1)) {
    if (IGNORED.test(st)) continue;
    const sub = /^subgraph\b\s*(.*)$/.exec(st);
    if (sub) {
      const titled = /^\S+?\s*\[(.*)\]$/.exec(sub[1]);
      const name = cleanLabel(titled ? titled[1] : sub[1]);
      if (!name) return null;
      lanes.push(name);
      if (!roles.some((r) => r.name === name)) roles.push({ name });
      continue;
    }
    if (/^end$/.test(st)) {
      if (lanes.length === 0) return null;
      lanes.pop();
      continue;
    }

    let group = readGroup(st);
    if (!group) return null;
    while (group.rest) {
      const link = readLink(group.rest);
      if (!link) return null;
      const next = readGroup(link.rest);
      if (!next) return null;
      for (const a of group.keys) {
        for (const b of next.keys) {
          const extra = link.label ? { label: link.label } : {};
          if (link.forward) edges.push({ sourceKey: a, targetKey: b, ...extra });
          if (link.back) edges.push({ sourceKey: b, targetKey: a, ...extra });
        }
      }
      group = next;
    }
  }
  if (nodes.size === 0) return null;

  const hasIn = new Set(edges.map((e) => e.targetKey));
  const hasOut = new Set(edges.map((e) => e.sourceKey));
  return {
    roles,
    edges,
    nodes: Array.from(nodes.values()).map(({ round, ...node }) => {
      const label = node.label ?? node.key;
      const canStart = !hasIn.has(node.key);
      const canEnd = !hasOut.has(node.key);
      let type = node.type;
      if (isStartLabel(label) && canStart) type = 'START';
      else if (isEndLabel(label) && canEnd) type = 'END';
      else if (round && canStart && !canEnd) type = 'START';
      else if (round && canEnd && !canStart) type = 'END';
      return { ...node, type };
    }),
  };
}

/**
 * LLM の解析結果（ロール・種別の推定を含む）に、構文解析で得た矢印を上書きする。
 * LLM がノードのキーを変えてしまい対応が取れないときは、構文解析の結果をそのまま使う。
 */
export function mergeFlowchartEdges<
  T extends { roles: FlowchartRole[]; nodes: FlowchartNode[]; edges: FlowchartEdge[] },
>(ai: T, flowchart: ParsedFlowchart): T | ParsedFlowchart {
  const aiKeys = new Set(ai.nodes.map((n) => n.key));
  if (!flowchart.nodes.every((n) => aiKeys.has(n.key))) return flowchart;
  return { ...ai, edges: flowchart.edges };
}

export interface FlowchartExportNode {
  id: string;
  type: string;
  label: string;
  /** レーン（ロール）名。未割当は null。 */
  roleName: string | null;
}
export interface FlowchartExportEdge {
  sourceNodeId: string;
  targetNodeId: string;
  label?: string | null;
  condition?: string | null;
}

/** 種別ごとの形。parseMermaidFlowchart が同じ種別として読み戻せるもの。 */
const EXPORT_SHAPES: Record<string, [string, string]> = {
  START: ['([', '])'],
  END: ['([', '])'],
  DECISION: ['{', '}'],
  DATA_STORE: ['[(', ')]'],
  SYSTEM_INTEGRATION: ['[[', ']]'],
  MANUAL_OPERATION: ['[/', '/]'],
};

/** 引用符で囲んだラベル。図の構文や HTML として読まれる記号は文字参照にする。 */
function quoteLabel(text: string): string {
  const escaped = text
    .trim()
    .replace(/["#%&<>|\\]/g, (ch) => (ch === '"' ? '#quot;' : `#${ch.charCodeAt(0)};`))
    .replace(/\r?\n/g, '<br/>');
  return `"${escaped}"`;
}

/**
 * フローを Mermaid flowchart にする。レーンは subgraph。
 * parseMermaidFlowchart で読み戻すと、ラベル・レーン・矢印が元どおりになる形で書く
 * （レーンは nodes に出てくる順）。
 */
export function toMermaidFlowchart(nodes: FlowchartExportNode[], edges: FlowchartExportEdge[]): string {
  const lines = ['flowchart TD'];
  const nodeLine = (n: FlowchartExportNode) => {
    const [open, close] = EXPORT_SHAPES[n.type] ?? ['[', ']'];
    return `${n.id}${open}${quoteLabel(n.label)}${close}`;
  };
  const lanes = [...new Set(nodes.flatMap((n) => n.roleName ?? []))];
  lanes.forEach((lane, i) => {
    lines.push(`  subgraph lane${i + 1} [${quoteLabel(lane)}]`);
    for (const n of nodes) if (n.roleName === lane) lines.push(`    ${nodeLine(n)}`);
    lines.push('  end');
  });
  for (const n of nodes) if (n.roleName === null) lines.push(`  ${nodeLine(n)}`);
  for (const e of edges) {
    const label = e.label?.trim() || e.condition?.trim(); // 画面の矢印と同じ（ラベル、無ければ条件）
    lines.push(`  ${e.sourceNodeId} -->${label ? `|${quoteLabel(label)}|` : ''} ${e.targetNodeId}`);
  }
  return `${lines.join('\n')}\n`;
}
