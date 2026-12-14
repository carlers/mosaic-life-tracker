import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PROJECT_OWNER, REPOSITORY, ROUTES } from './route-issue.mjs';

const API = 'https://api.github.com';
const MAX_PAGES = 200;
const fieldsToCompare = ['Status', 'Delivery stage', 'Blocked'];

function issueKey(repository, number) {
  return repository + '#' + number;
}

export function evaluateProjectAudit(issues, memberships) {
  if (!Array.isArray(issues) || !Array.isArray(memberships)) throw Error('Invalid audit input');
  const byIssue = new Map();
  for (const member of memberships) {
    if (member.repository !== REPOSITORY) continue;
    const key = issueKey(member.repository, member.number);
    byIssue.set(key, [...(byIssue.get(key) ?? []), member]);
  }
  const coverageMissing = [];
  const unroutedOpen = [];
  const missingRoutes = [];
  const completedMismatch = [];
  const canceledMismatch = [];
  const inconsistent = [];
  const expected = new Set();
  for (const issue of issues) {
    if (issue.repository !== REPOSITORY) throw Error('Issue outside audited repository');
    const key = issueKey(issue.repository, issue.number);
    if (expected.has(key)) throw Error('Duplicate canonical issue');
    expected.add(key);
    const assigned = byIssue.get(key) ?? [];
    if (!assigned.length) coverageMissing.push(issue.number);
    const routes = ROUTES.filter(route => issue.labels.some(label =>
      typeof label === 'string' && label.toLowerCase() === route.label));
    if (issue.state === 'open') {
      if (!routes.length) unroutedOpen.push(issue.number);
      for (const route of routes) {
        if (!assigned.some(member => member.project === route.number))
          missingRoutes.push({ issue: issue.number, project: route.number });
      }
    }
    if (issue.state === 'closed' && issue.reason === 'completed' &&
        assigned.some(member => member.fields.Status !== 'Done'))
      completedMismatch.push(issue.number);
    if (issue.state === 'closed' && issue.reason === 'not_planned' &&
        assigned.some(member => ['Done', 'In Progress', 'Verification'].includes(member.fields.Status)))
      canceledMismatch.push(issue.number);
  }
  for (const [key, assigned] of byIssue) {
    if (!expected.has(key)) continue;
    for (const field of fieldsToCompare) {
      if (new Set(assigned.map(member => member.fields[field] ?? null)).size > 1)
        inconsistent.push({ issue: assigned[0].number, field });
    }
  }
  const counts = {
    issues: issues.length,
    represented: issues.length - coverageMissing.length,
    memberships: memberships.filter(x => x.repository === REPOSITORY).length
  };
  const findings = { coverageMissing, unroutedOpen, missingRoutes,
    completedMismatch, canceledMismatch, inconsistent };
  return { counts, findings, ok: Object.values(findings).every(items => items.length === 0) };
}

async function requestJSON(fetcher, path, token, payload) {
  if (typeof token !== 'string' || !token) throw Error('Audit credential missing');
  const response = await fetcher(API + path, {
    method: payload ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'mosaic-readonly-project-audit',
      ...(payload ? { 'Content-Type': 'application/json' } : {})
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw Error('Read-only GitHub request failed: HTTP ' + response.status);
  const result = await response.json();
  if (result?.errors?.length) throw Error('Read-only Projects GraphQL query failed');
  return result;
}

const QUERY = [
  'query AuditProject($number: Int!, $cursor: String) {',
  'viewer { login }',
  'user(login: "carlers") { projectV2(number: $number) {',
  'id public closed',
  'items(first: 100, after: $cursor) {',
  'pageInfo { hasNextPage endCursor }',
  'nodes { content { __typename ... on Issue { number repository { nameWithOwner } } }',
  'fieldValues(first: 30) { nodes {',
  '... on ProjectV2ItemFieldSingleSelectValue { name field { ... on ProjectV2SingleSelectField { name } } }',
  '} } }',
  '} } } }'
].join('\n');

export async function runProjectAudit({ readToken, projectToken, fetcher = fetch }) {
  if (!readToken || !projectToken) throw Error('Both read-only repository and Projects credentials are required');
  const issues = [];
  let finished = false;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const path = '/repos/' + REPOSITORY + '/issues?state=all&per_page=100&page=' + page;
    const result = await requestJSON(fetcher, path, readToken);
    if (!Array.isArray(result) || result.length > 100) throw Error('Invalid Issues API page');
    for (const issue of result) {
      if (issue.pull_request) continue;
      if (!Number.isSafeInteger(issue.number) || !['open', 'closed'].includes(issue.state))
        throw Error('Invalid canonical issue');
      issues.push({
        repository: REPOSITORY, number: issue.number, state: issue.state,
        reason: issue.state_reason ?? null,
        labels: (issue.labels ?? []).map(label => label.name)
      });
    }
    if (result.length < 100) { finished = true; break; }
  }
  if (!finished) throw Error('Issues pagination limit reached without completion');
  const memberships = [];
  for (const route of ROUTES) {
    let cursor = null;
    let projectFinished = false;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await requestJSON(fetcher, '/graphql', projectToken,
        { query: QUERY, variables: { number: route.number, cursor } });
      const project = result?.data?.user?.projectV2;
      if (result?.data?.viewer?.login !== PROJECT_OWNER ||
          project?.id !== route.projectId || project?.public !== false ||
          project?.closed !== false)
        throw Error('Project identity/privacy verification failed for #' + route.number);
      const connection = project.items;
      if (!Array.isArray(connection?.nodes) || !connection?.pageInfo)
        throw Error('Invalid Projects pagination response');
      for (const item of connection.nodes) {
        const content = item?.content;
        if (content?.__typename !== 'Issue' ||
            content?.repository?.nameWithOwner !== REPOSITORY) continue;
        const fields = {};
        for (const value of item?.fieldValues?.nodes ?? []) {
          if (typeof value?.field?.name === 'string')
            fields[value.field.name] = value.name ?? null;
        }
        memberships.push({
          repository: REPOSITORY, number: content.number,
          project: route.number, fields
        });
      }
      if (!connection.pageInfo.hasNextPage) { projectFinished = true; break; }
      if (!connection.pageInfo.endCursor) throw Error('Missing Projects continuation cursor');
      cursor = connection.pageInfo.endCursor;
    }
    if (!projectFinished) throw Error('Projects pagination limit reached for #' + route.number);
  }
  return evaluateProjectAudit(issues, memberships);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await runProjectAudit({
      readToken: process.env.GITHUB_READ_TOKEN,
      projectToken: process.env.MOSAIC_PROJECTS_ROUTING_TOKEN
    });
    // Output only public application issue numbers, never tokens or private item content.
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write('MOSAIC_PROJECT_AUDIT_FAILED: ' + error.message + '\n');
    process.exitCode = 1;
  }
}
