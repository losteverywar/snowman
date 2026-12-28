import { ENGINES } from '../shared/engines'
import { parseRepoUrl } from '../shared/github'
import type { Project } from '../shared/types'

const README_LIMIT = 200_000

async function get(path: string, accept: string): Promise<Response> {
  try {
    return await fetch(`https://api.github.com/${path}`, {
      headers: { Accept: accept, 'User-Agent': 'desktop-app', 'X-GitHub-Api-Version': '2022-11-28' },
      signal: AbortSignal.timeout(20_000)
    })
  } catch {
    throw new Error('GitHub could not be reached. Check your internet connection and try again.')
  }
}

/** Reads public details only. Nothing is downloaded to disk or run. */
export async function fetchProject(input: string, previous?: Project): Promise<Project> {
  const slug = parseRepoUrl(input)
  if (!slug) throw new Error('That is not a GitHub project link. It should look like https://github.com/owner/project')

  const [res, readmeRes] = await Promise.all([
    get(`repos/${slug}`, 'application/vnd.github+json'),
    get(`repos/${slug}/readme`, 'application/vnd.github.raw+json')
  ])
  if (res.status === 404) throw new Error(`GitHub has no public project called ${slug}. Check the link, or it may be private.`)
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0'))
    throw new Error('GitHub is limiting requests from this connection. Try again in about an hour.')
  if (!res.ok) throw new Error(`GitHub answered with an error (${res.status}). Try again later.`)

  const r = (await res.json()) as any
  const id: string = r.full_name
  const spdx: string | null = r.license?.spdx_id ?? null
  const engine = ENGINES.find((e) => e.repo.toLowerCase() === id.toLowerCase())
  return {
    id,
    url: `https://github.com/${id}`,
    description: r.description ?? '',
    stars: r.stargazers_count ?? 0,
    language: r.language ?? null,
    licenseId: engine?.license ?? (spdx && spdx !== 'NOASSERTION' ? spdx : null),
    homepage: /^https?:\/\//.test(r.homepage ?? '') ? r.homepage : null,
    pushedAt: r.pushed_at ?? null,
    sizeKb: r.size ?? 0,
    archived: Boolean(r.archived),
    topics: r.topics ?? [],
    readme: readmeRes.ok ? (await readmeRes.text()).slice(0, README_LIMIT) : (previous?.readme ?? ''),
    addedAt: previous?.addedAt ?? Date.now(),
    refreshedAt: Date.now(),
    notes: previous?.notes ?? '',
    engine: engine?.id ?? null
  }
}
