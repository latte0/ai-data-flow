import { describe, expect, it } from 'vitest';
import { activeNavHrefs } from './nav-active';

const b = '/dashboard/projects/p1';
const TOP = ['/dashboard', '/dashboard/projects'];
const NAV = [
  `${b}/flows`,
  `${b}/rag`,
  `${b}/rag/settings`,
  `${b}/tasks`,
  `${b}/tasks?view=board`,
  `${b}/tasks/agile`,
];
const active = (path: string, query = '') =>
  activeNavHrefs(NAV, path, new URLSearchParams(query));

describe('activeNavHrefs', () => {
  it('プロンプト設定を開いたとき、RAG索引は選択中にしない', () => {
    expect(active(`${b}/rag/settings`)).toEqual([`${b}/rag/settings`]);
    expect(active(`${b}/rag`)).toEqual([`${b}/rag`]);
  });

  it('看板とアジャイルを開いたとき、タスク管理は選択中にしない', () => {
    expect(active(`${b}/tasks`, 'view=board')).toEqual([`${b}/tasks?view=board`]);
    expect(active(`${b}/tasks/agile`)).toEqual([`${b}/tasks/agile`]);
    expect(active(`${b}/tasks`, 'view=table')).toEqual([`${b}/tasks`]);
  });

  it('メニューに無い下の階層のページでは、その親を選択中にする', () => {
    expect(active(`${b}/flows/f1`)).toEqual([`${b}/flows`]);
  });

  it('名前が前方一致するだけの別ページは選択中にしない', () => {
    expect(active(`${b}/flows-old`)).toEqual([]);
  });

  it('上のメニューは、プロジェクトの中でも「プロジェクト」だけを選択中にする', () => {
    expect(activeNavHrefs(TOP, `${b}/rag/settings`, new URLSearchParams())).toEqual(['/dashboard/projects']);
    expect(activeNavHrefs(TOP, '/dashboard', new URLSearchParams())).toEqual(['/dashboard']);
  });
});
