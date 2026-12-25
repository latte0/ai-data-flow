import { mergeFlowchartEdges, parseMermaidFlowchart, toMermaidFlowchart } from './mermaid-flowchart';

const pairs = (src: string) =>
  parseMermaidFlowchart(src)!.edges.map((e) => `${e.sourceKey}>${e.targetKey}${e.label ? `:${e.label}` : ''}`);

describe('parseMermaidFlowchart', () => {
  it('矢印の向きを書かれたとおりに読む（チェーン・ラベル・線種）', () => {
    expect(
      pairs(`flowchart LR
        A[受注] --> B{在庫あり?} -->|はい| C[出荷]
        B -- いいえ --> D[発注]
        D -.-> B
        C ==> E((終了))`),
    ).toEqual(['A>B', 'B>C:はい', 'B>D:いいえ', 'D>B', 'C>E']);
  });

  it('逆向き・双方向の矢印を正しく展開する', () => {
    expect(pairs('graph TD\nA <-- B')).toEqual(['B>A']);
    expect(pairs('graph TD\nA <--> B')).toEqual(['A>B', 'B>A']);
  });

  it('& による多対多とセミコロン区切りを読む', () => {
    expect(pairs('graph TD; A & B --> C; C --> D')).toEqual(['A>C', 'B>C', 'C>D']);
  });

  it('ノードの形を種別へ、subgraph をロールへ写す', () => {
    const r = parseMermaidFlowchart(`flowchart TD
      %% コメント
      subgraph sales [営業部]
        S([開始]) --> A["受注入力<br/>(画面)"]
      end
      subgraph 倉庫
        A --> D{在庫?}
        D -->|有| DB[(在庫DB)]
        D -->|無| API[[発注API]]
      end
      API --> Z((終了))
      classDef x fill:#fff
      class A x`)!;
    expect(r.roles.map((x) => x.name)).toEqual(['営業部', '倉庫']);
    const byKey = Object.fromEntries(r.nodes.map((x) => [x.key, x]));
    expect(byKey.S).toMatchObject({ type: 'START', label: '開始', roleName: '営業部' });
    expect(byKey.A).toMatchObject({ type: 'PROCESS', label: '受注入力 (画面)', roleName: '営業部' });
    expect(byKey.D).toMatchObject({ type: 'DECISION', roleName: '倉庫' });
    expect(byKey.DB.type).toBe('DATA_STORE');
    expect(byKey.API.type).toBe('SYSTEM_INTEGRATION');
    expect(byKey.Z.type).toBe('END');
    expect(byKey.Z.roleName).toBeUndefined();
  });

  it('丸ノードはラベルが無くても入出の向きから開始/終了を決める', () => {
    const r = parseMermaidFlowchart('graph LR\nX((受付)) --> B[処理] --> Y((完成))')!;
    expect(r.nodes.map((x) => x.type)).toEqual(['START', 'PROCESS', 'END']);
  });

  it('ハイフンを含む id と矢印を取り違えない', () => {
    expect(pairs('graph LR\norder-1-->order-2')).toEqual(['order-1>order-2']);
  });

  it('flowchart 以外・読めない構文は null（AI 解析へ回す）', () => {
    expect(parseMermaidFlowchart('sequenceDiagram\nA->>B: hi')).toBeNull();
    expect(parseMermaidFlowchart('flowchart TD\nA ???? B')).toBeNull();
    expect(parseMermaidFlowchart('')).toBeNull();
  });
});

describe('mergeFlowchartEdges', () => {
  const flowchart = parseMermaidFlowchart('graph LR\nA[受注] -->|確定| B[出荷]')!;

  it('AI が向きを取り違えても、構文どおりの矢印で上書きする', () => {
    const ai = {
      roles: [{ name: '営業' }],
      nodes: [
        { key: 'A', label: '受注', type: 'PROCESS', roleName: '営業' },
        { key: 'B', label: '出荷', type: 'PROCESS', roleName: '営業' },
      ],
      edges: [{ sourceKey: 'B', targetKey: 'A' }],
    };
    const merged = mergeFlowchartEdges(ai, flowchart);
    expect(merged.edges).toEqual([{ sourceKey: 'A', targetKey: 'B', label: '確定' }]);
    expect(merged.nodes[0].roleName).toBe('営業');
  });

  it('AI がキーを変えてしまった場合は構文解析の結果をそのまま使う', () => {
    const ai = { roles: [], nodes: [{ key: 'n1', label: '受注' }], edges: [] };
    expect(mergeFlowchartEdges(ai, flowchart)).toEqual(flowchart);
  });
});

describe('toMermaidFlowchart（書き出した図は、そのまま取り込める）', () => {
  const id = (n: number) => `${n}f0e1d2c-3b4a-4c5d-8e6f-0a1b2c3d4e5${n}`;
  const nodes = [
    { id: id(1), type: 'START', label: '受付', roleName: '営業部' },
    { id: id(2), type: 'PROCESS', label: '見積[概算]を"作成" #1; 50%%OFF | A<B & C\\n', roleName: '営業部' },
    { id: id(3), type: 'DECISION', label: '在庫(国内){あり}?', roleName: '倉庫 [東京]' },
    { id: id(4), type: 'DATA_STORE', label: '在庫DB', roleName: '倉庫 [東京]' },
    { id: id(5), type: 'SYSTEM_INTEGRATION', label: '発注API', roleName: null },
    { id: id(6), type: 'MANUAL_OPERATION', label: '手配\n確認', roleName: '営業部' },
    { id: id(7), type: 'END', label: '納品済み', roleName: null },
  ];
  const edges = [
    { sourceNodeId: id(1), targetNodeId: id(2) },
    { sourceNodeId: id(2), targetNodeId: id(3), label: '見積|"確定"' },
    { sourceNodeId: id(3), targetNodeId: id(4), label: 'はい', condition: '在庫 > 0' },
    { sourceNodeId: id(3), targetNodeId: id(5), label: null, condition: '在庫 = 0' },
    { sourceNodeId: id(5), targetNodeId: id(6) },
    { sourceNodeId: id(6), targetNodeId: id(7) },
  ];
  const parsed = parseMermaidFlowchart(toMermaidFlowchart(nodes, edges))!;

  it('ラベル・種別・レーンが元どおり読める（記号・括弧を含んでも。改行だけは空白になる）', () => {
    expect(parsed.roles.map((r) => r.name)).toEqual(['営業部', '倉庫 [東京]']);
    expect(new Map(parsed.nodes.map((n) => [n.key, [n.type, n.label, n.roleName ?? null]]))).toEqual(
      new Map(nodes.map((n) => [n.id, [n.type, n.label.replace('\n', ' '), n.roleName]])),
    );
  });

  it('矢印の文字は画面と同じ（ラベル、無ければ条件）', () => {
    expect(parsed.edges.map((e) => [e.sourceKey, e.targetKey, e.label])).toEqual(
      edges.map((e) => [e.sourceNodeId, e.targetNodeId, e.label || e.condition || undefined]),
    );
  });

  it('文字参照は 1 回だけ戻す', () => {
    const r = parseMermaidFlowchart('graph TD\nA["#quot;x#quot; &amp;lt; #35;quot;"] --> B')!;
    expect(r.nodes[0].label).toBe('"x" &lt; #quot;');
  });
});
