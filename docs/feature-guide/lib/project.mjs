import { API } from './common.mjs'

const NAME = process.env.GUIDE_PROJECT ?? '発注業務DX'

async function reader(token) {
  return async (path) => {
    const response = await fetch(`${API}/api${path}`, { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) throw new Error(`${response.status} ${path}`)
    return response.json()
  }
}

/** 撮影に使う案件のID。 */
export async function project({ token }) {
  const get = await reader(token)
  for (const organization of await get('/organizations')) {
    const found = (await get(`/organizations/${organization.id}/projects`)).find((item) => item.name === NAME)
    if (found) return found.id
  }
  throw new Error(`案件「${NAME}」がありません`)
}

/** 台本から使う案件のURLとID（base・ASIS/TOBEフロー・課題ツリー）。 */
export async function context(stage) {
  const get = await reader(stage.token)
  const id = await project(stage)
  const flows = await get(`/business-flows/project/${id}`)
  const trees = await get(`/projects/${id}/issue-trees`)
  return {
    id,
    base: `/dashboard/projects/${id}`,
    asis: flows.find((flow) => flow.kind === 'ASIS')?.id,
    tobe: flows.find((flow) => flow.kind === 'TOBE')?.id,
    tree: (trees.trees ?? trees)[0]?.id,
  }
}
