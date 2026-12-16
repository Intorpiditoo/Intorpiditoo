// Reads my public GitHub data and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN. Without it, prints a message and leaves everything as it is.
import fs from 'node:fs/promises';

const here = new URL('./', import.meta.url);
const config = JSON.parse(await fs.readFile(new URL('config.json', here), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set: nothing fetched. The cards will use saved data, or sample data if there is none.');
  process.exit(0);
}

async function query(text, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query: text, variables }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors) throw new Error(`GitHub API ${res.status}: ${body.errors?.map(e => e.message).join('; ') ?? body.message ?? 'no details'}`);
  return body.data;
}

const login = config.username;
const base = await query(`query($login: String!, $prs: String!, $issues: String!) {
  user(login: $login) {
    followers { totalCount }
    contributionsCollection {
      contributionYears
      contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } }
    }
  }
  prs: search(query: $prs, type: ISSUE) { issueCount }
  issues: search(query: $issues, type: ISSUE) { issueCount }
}`, { login, prs: `author:${login} type:pr is:public`, issues: `author:${login} type:issue is:public` });
if (!base.user) throw new Error(`GitHub user "${login}" not found`);

// Commits: one query per year of activity, public repositories only.
let commits = 0;
for (const year of base.user.contributionsCollection.contributionYears) {
  const data = await query(`query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) { contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository(maxRepositories: 100) { repository { isPrivate } contributions { totalCount } }
    } }
  }`, { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });
  for (const r of data.user.contributionsCollection.commitContributionsByRepository) if (!r.repository.isPrivate) commits += r.contributions.totalCount;
}

// Public repositories I own: stars and language sizes (forks do not count).
let repos = 0, stars = 0, cursor = null;
const sizes = {};
do {
  const { user } = await query(`query($login: String!, $cursor: String) {
    user(login: $login) { repositories(first: 100, after: $cursor, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { stargazerCount languages(first: 50, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
    } }
  }`, { login, cursor });
  const page = user.repositories;
  repos = page.totalCount;
  for (const repo of page.nodes) {
    stars += repo.stargazerCount;
    for (const { size, node } of repo.languages.edges) sizes[node.name] = (sizes[node.name] ?? 0) + size;
  }
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);

const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const data = {
  username: login,
  commits, pullRequests: base.prs.issueCount, issues: base.issues.issueCount, stars, repos,
  followers: base.user.followers.totalCount,
  languages: Object.entries(sizes).map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size || a.name.localeCompare(b.name)),
  calendar: base.user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays)
    .map(d => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 })),
};

await fs.mkdir(new URL('data/', here), { recursive: true });
await fs.writeFile(new URL('data/github.json', here), JSON.stringify(data, null, 2) + '\n');
console.log(`Saved profile/data/github.json: ${commits} commits, ${data.pullRequests} PRs, ${data.issues} issues, ${stars} stars, ${repos} repos, ${data.followers} followers, ${data.languages.length} languages.`);
