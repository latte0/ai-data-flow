// 「質問に答えて見つける」の質問と、答えから作るリスクの候補。AI は使わない。
// どの質問も「はい」が良い状態になる聞き方にする。

import type { RiskCategory, RiskInput } from './risks';

export type RiskAnswer = 'yes' | 'no' | 'unknown';
export const RISK_ANSWERS: { value: RiskAnswer; label: string }[] = [
  { value: 'yes', label: 'はい' },
  { value: 'no', label: 'いいえ' },
  { value: 'unknown', label: 'わからない' },
];

export interface RiskQuestion {
  key: string;
  question: string;
  hint: string;
  categoryName: string;
  risk: Required<Pick<RiskInput, 'event' | 'impactScore' | 'strategy' | 'responsePlan' | 'contingencyPlan' | 'trigger'>>;
}

export const RISK_QUESTIONS: RiskQuestion[] = [
  {
    key: 'goal',
    question: '「何がどうなれば成功か」を、1文で言えますか？',
    hint: '例：見積にかかる時間が、3日から1日になる',
    categoryName: 'スコープ',
    risk: {
      event: '成功の基準があいまいなため、終わったかどうかで、あとでもめるおそれがある',
      impactScore: 4, strategy: '回避',
      responsePlan: '何がいくつになれば成功かを1文で書き、最後に決める人に見てもらう。',
      contingencyPlan: 'できていることを一覧にし、残りを次の段階に分けるか相談する。',
      trigger: '関係者に成功の基準を聞くと、人によって答えが違う',
    },
  },
  {
    key: 'decider',
    question: '最後に決める人は、1人に決まっていますか？',
    hint: '意見が割れたときに「これでいく」と言える人',
    categoryName: 'ステークホルダー',
    risk: {
      event: '最後に決める人がはっきりしないため、意見が割れたときに止まるおそれがある',
      impactScore: 4, strategy: '回避',
      responsePlan: '決めることの種類ごとに、最後に決める人を1人ずつ書き、本人に確かめる。',
      contingencyPlan: '決められないことを一覧にし、依頼元の責任者に決める人を指名してもらう。',
      trigger: '同じ議題が、2回続けて次の会議に持ち越される',
    },
  },
  {
    key: 'scope',
    question: '「今回はやらないこと」を書いたものがありますか？',
    hint: '次の段階でやること、対象にしない部署や業務など',
    categoryName: 'スコープ',
    risk: {
      event: 'やらないことを決めていないため、要望が増え続け、期限と費用が合わなくなるおそれがある',
      impactScore: 4, strategy: '回避',
      responsePlan: 'やらないことを5つ書き出し、依頼した人と合わせる。新しい要望の受け方も決める。',
      contingencyPlan: '増えた要望に順番を付け、今回と次回に分けて合意する。',
      trigger: '予定になかった要望が、1週間に3件以上出る',
    },
  },
  {
    key: 'buffer',
    question: '日程に、遅れたときのための空きがありますか？',
    hint: '全体の1割くらいが目安。3か月なら10日ほど',
    categoryName: 'スケジュール',
    risk: {
      event: '日程に空きがないため、1つの遅れが全体の遅れになるおそれがある',
      impactScore: 4, strategy: '軽減',
      responsePlan: '遅れると全体が止まる作業を3つ選び、その後ろに空きの日を入れる。',
      contingencyPlan: '期限までに要るものと、あとでよいものを分け、あとでよいものを外す。',
      trigger: '空きの日を、予定の半分より前に使い切る',
    },
  },
  {
    key: 'key-person',
    question: '中心の人が1週間休んでも、作業は止まりませんか？',
    hint: 'その人しか知らないこと、その人しかできない作業がないか',
    categoryName: '組織（体制・リソース）',
    risk: {
      event: '1人しか知らない作業があるため、その人が休むと止まるおそれがある',
      impactScore: 4, strategy: '軽減',
      responsePlan: '中心の人に、自分しか知らないことを書き出してもらい、代わりの人を決める。',
      contingencyPlan: '止められない作業だけを選び、代わりの人が引き継ぐ。',
      trigger: '中心の人の作業が、2つ以上続けて遅れる',
    },
  },
  {
    key: 'field',
    question: '実際に使う現場の人に、いまのやり方を聞きましたか？',
    hint: '標準の流れだけでなく、例外や、紙・Excelでの作業も',
    categoryName: '品質',
    risk: {
      event: '現場のいまのやり方を聞けていないため、例外の作業で使えないものを作るおそれがある',
      impactScore: 4, strategy: '回避',
      responsePlan: '使う人を2〜3人選び、いつもの作業を横で見せてもらう。困ったときの対応も聞く。',
      contingencyPlan: '使えなかった例外を一覧にし、手で補う方法を先に決める。',
      trigger: '画面を見せたときに「この場合はどうするのか」が3つ以上出る',
    },
  },
  {
    key: 'data',
    question: 'いま使っているデータを、だれが直して移すか決まっていますか？',
    hint: 'Excelや紙の台帳も含む。移すものがなければ「はい」',
    categoryName: '技術',
    risk: {
      event: 'データを直して移す担当がいないため、移す作業が終わらず、使い始めが遅れるおそれがある',
      impactScore: 4, strategy: '軽減',
      responsePlan: '移すデータを一覧にし、1つずつ直す人と終える日を決める。まず100件で試す。',
      contingencyPlan: 'よく使うデータだけを先に移し、残りは前の仕組みで見られるようにしておく。',
      trigger: '試しに移したデータの1割以上に、抜けや違いがある',
    },
  },
  {
    key: 'integration',
    question: 'つなぐ相手の仕組みに詳しい人と、話ができていますか？',
    hint: '基幹システムや会計ソフトなど。つなぐ相手がなければ「はい」',
    categoryName: '技術',
    risk: {
      event: 'つなぐ相手の仕組みに詳しい人と話せていないため、終わりのほうでつながらないとわかるおそれがある',
      impactScore: 5, strategy: '軽減',
      responsePlan: '相手の仕組みの担当か保守の会社に連絡し、渡せる項目・形・時間を聞く。1件だけ試す日を決める。',
      contingencyPlan: 'つながるまでは、ファイルの受け渡しで動かす。',
      trigger: '試しに1件つなぐ日が、2回延びる',
    },
  },
  {
    key: 'test',
    question: '使い始める前に、だれが何を試すか決まっていますか？',
    hint: '試す人、試す内容、合格とする基準、直す期間',
    categoryName: '品質',
    risk: {
      event: '試す人と内容を決めていないため、使い始めてから問題が見つかるおそれがある',
      impactScore: 4, strategy: '回避',
      responsePlan: '試す人を2人決め、いつもの作業10件を、試す内容として書き出す。直す期間も日程に入れる。',
      contingencyPlan: '問題の大きいものだけを直し、残りは手で補う方法を伝えて使い始める。',
      trigger: '使い始める日の1か月前に、試す人が決まっていない',
    },
  },
  {
    key: 'training',
    question: '使う人に教える時間と、教える人を決めていますか？',
    hint: '前のやり方と並べて使う期間、困ったときの聞き先も',
    categoryName: 'ステークホルダー',
    risk: {
      event: '使い方を教える準備がないため、作っても使われず、前のやり方に戻るおそれがある',
      impactScore: 4, strategy: '軽減',
      responsePlan: '部署ごとに教える人を1人決め、30分の説明の日を2回入れる。困ったときの聞き先も決める。',
      contingencyPlan: '使っていない人に理由を聞き、いちばん多い理由から直す。',
      trigger: '使い始めて2週間たっても、使った人が半分に届かない',
    },
  },
  {
    key: 'privacy',
    question: '個人や取引先の情報を、だれが見てよいか決まっていますか？',
    hint: '社外のサービスやAIに入れてよい情報の範囲も',
    categoryName: 'セキュリティ',
    risk: {
      event: '見てよい人の範囲を決めていないため、情報が漏れたり、作り直しになったりするおそれがある',
      impactScore: 5, strategy: '回避',
      responsePlan: '扱う情報を一覧にし、部署ごとに見てよいものを表にする。情報の担当の人に確かめてもらう。',
      contingencyPlan: '見られる人をいったん最小にし、必要な人から順に広げる。',
      trigger: '決める前に、本物の情報を入れて試そうとしている',
    },
  },
];

export interface RiskAnswerCandidate {
  key: string;
  input: RiskInput;
}

/** 「いいえ」「わからない」の答えを、リスクの候補にする。登録済みと同じ文は出さない。 */
export function answersToCandidates(
  answers: Partial<Record<string, RiskAnswer>>,
  categories: readonly Pick<RiskCategory, 'id' | 'name'>[],
  existing: readonly string[],
): RiskAnswerCandidate[] {
  const known = new Set(existing.map((event) => event.trim()));
  return RISK_QUESTIONS.flatMap(({ key, question, categoryName, risk }) => {
    const answer = answers[key];
    if ((answer !== 'no' && answer !== 'unknown') || known.has(risk.event!)) return [];
    const label = RISK_ANSWERS.find((a) => a.value === answer)!.label;
    return [{
      key,
      input: {
        ...risk,
        probabilityScore: answer === 'no' ? 4 : 3,
        responsePlan: answer === 'no'
          ? risk.responsePlan
          : `まず、いまどうなっているかを知っている人に確かめる。決まっていなければ、${risk.responsePlan}`,
        type: 'リスク',
        riskType: 'THREAT',
        lifecycle: 'IDENTIFIED',
        categoryId: categories.find((c) => c.name === categoryName)?.id ?? null,
        note: `質問「${question}」に「${label}」と答えたため。`,
      },
    }];
  });
}
