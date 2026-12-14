import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateProjectAudit, runProjectAudit } from './audit-projects.mjs';
import { PROJECT_OWNER, REPOSITORY, ROUTES } from './route-issue.mjs';

const issue = (number, state = 'open', reason = null, labels = ['area:everyday']) =>
  ({ repository: REPOSITORY, number, state, reason, labels });
const member = (number, project = 3, status = 'Backlog', stage = null) =>
  ({ repository: REPOSITORY, number, project,
    fields: { Status: status, 'Delivery stage': stage } });
const response = (payload, status = 200) => new Response(JSON.stringify(payload), { status });

test('complete routed open and completed history pass, without conflating dev with production', () => {
  const result = evaluateProjectAudit(
    [issue(1), issue(2, 'closed', 'completed', [])],
    [member(1, 3, 'Verification', 'Dev'), member(2, 9, 'Done')]
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.counts, { issues: 2, represented: 2, memberships: 2 });
});
test('missing issue membership and unmatched area-routing are visible', () => {
  const x = evaluateProjectAudit(
    [issue(1, 'open', null, ['area:everyday', 'area:release-1.0']),
      issue(2, 'closed', 'completed', [])],
    [member(1, 3, 'Verification', 'Dev')]
  );
  assert.equal(x.ok, false);
  assert.deepEqual(x.findings.coverageMissing, [2]);
  assert.deepEqual(x.findings.missingRoutes, [{ issue: 1, project: 5 }]);
});
test('open unlabeled issues fail inspection, without inventing a classification', () => {
  const x = evaluateProjectAudit([issue(4, 'open', null, [])], [member(4, 9)]);
  assert.deepEqual(x.findings.unroutedOpen, [4]);
  assert.equal(x.ok, false);
});
test('closed completed cannot linger in backlog and canceled cannot be falsely done', () => {
  const x = evaluateProjectAudit(
    [issue(5, 'closed', 'completed', []), issue(6, 'closed', 'not_planned', [])],
    [member(5, 3, 'Backlog'), member(6, 9, 'Done')]
  );
  assert.deepEqual(x.findings.completedMismatch, [5]);
  assert.deepEqual(x.findings.canceledMismatch, [6]);
});
test('canceled history with blank status remains a native closed-not-planned issue', () => {
  const x = evaluateProjectAudit(
    [issue(6, 'closed', 'not_planned', [])], [member(6, 9, null)]
  );
  assert.equal(x.ok, true);
});
test('cross-listed Status and Delivery stage must agree without inferring release', () => {
  const x = evaluateProjectAudit([issue(7, 'open', null, ['area:everyday', 'area:product'])],
    [member(7, 3, 'Verification', 'Dev'), member(7, 8, 'Backlog', 'Preview')]);
  assert.deepEqual(x.findings.inconsistent,
    [{ issue: 7, field: 'Status' }, { issue: 7, field: 'Delivery stage' }]);
});
test('duplicate canonical source or foreign repository issue fails closed', () => {
  assert.throws(() => evaluateProjectAudit([issue(1), issue(1)], []), /Duplicate/);
  assert.throws(() => evaluateProjectAudit([{ ...issue(1), repository: 'other/repo' }], []), /outside/);
});
test('real audit API path uses read-only queries and verifies every project owner/visibility', async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    requests.push({ url, options });
    if (url.includes('/issues?')) return response([
      { number: 1, state: 'open', state_reason: null,
        labels: [{ name: 'area:everyday' }] },
      { number: 999, state: 'open', pull_request: {}, labels: [] }
    ]);
    const { query, variables } = JSON.parse(options.body);
    assert.doesNotMatch(query, /\bmutation\b/);
    const route = ROUTES.find(item => item.number === variables.number);
    return response({ data: { viewer: { login: PROJECT_OWNER },
      user: { projectV2: {
        id: route.projectId, public: false, closed: false,
        items: {
          pageInfo: { hasNextPage: false, endCursor: null },
          nodes: variables.number === 3 ? [{
            content: { __typename: 'Issue', number: 1,
              repository: { nameWithOwner: REPOSITORY } },
            fieldValues: { nodes: [{ name: 'Verification',
              field: { name: 'Status' } }, { name: 'Dev',
              field: { name: 'Delivery stage' } }] }
          }] : []
        }
      } }
    } });
  };
  const result = await runProjectAudit({
    readToken: 'repo-read', projectToken: 'projects-read',
    fetcher
  });
  assert.equal(result.ok, true);
  assert.equal(requests.length, ROUTES.length + 1);
  assert.equal(requests[0].options.method, 'GET');
  assert.ok(requests.slice(1).every(x => x.options.method === 'POST'));
  assert.ok(requests.every(x => !x.options.body || !x.options.body.includes('addProjectV2ItemById')));
});
test('wrong private Project owner or missing credential fails closed', async () => {
  await assert.rejects(runProjectAudit({ readToken: '', projectToken: 'x' }), /credentials/);
  const fetcher = async url => url.includes('/issues?')
    ? response([{ number: 1, state: 'open', labels: [] }])
    : response({ data: { viewer: { login: 'wrong-user' },
        user: { projectV2: { id: ROUTES[0].projectId, public: false,
          closed: false, items: { nodes: [], pageInfo: { hasNextPage: false } } } } } });
  await assert.rejects(runProjectAudit({ readToken: 'x', projectToken: 'y', fetcher }),
    /identity\/privacy/);
});
