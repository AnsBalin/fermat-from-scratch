// The program behind "Report a problem". Run by `npm test`.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { MAX_MESSAGE, readReport } from '../../report-worker/worker.mjs';

const SITE = 'https://book.example';
const good = { message: 'The sign in line 3\nis wrong.', email: 'reader@mail.example', page: '/nodes/0110/', title: 'Frey curves', website: '', token: 't' };
let sent, verdict, env;

beforeEach(() => {
  sent = [];
  verdict = { success: true, hostname: 'book.example', action: 'report' };
  const open = { limit: async () => ({ success: true }) };
  env = { SITE, REPORT_FROM: 'reports@book.example', REPORT_TO: 'owner@mail.example', TURNSTILE_SECRET: 's', PER_READER: open, OVERALL: open, EMAIL: { send: async (m) => void sent.push(m) } };
  mock.method(globalThis, 'fetch', async () => Response.json(verdict));
  mock.method(console, 'error', () => {});
});
afterEach(() => mock.restoreAll());

const post = (data, headers = { origin: SITE }) =>
  worker.fetch(new Request(`${SITE}/api/report`, { method: 'POST', headers, body: typeof data === 'string' ? data : JSON.stringify(data) }), env);
const refused = async (response, status, error) => {
  assert.equal(response.status, status);
  assert.equal((await response.json()).error, error);
  assert.equal(sent.length, 0);
};

test('a report is emailed, and a reply goes to the reader', async () => {
  assert.equal((await post(good)).status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'owner@mail.example');
  assert.equal(sent[0].replyTo, 'reader@mail.example');
  assert.equal(sent[0].subject, 'Problem reported: Frey curves');
  assert.match(sent[0].text, /^The sign in line 3\nis wrong\.\n/);
  assert.match(sent[0].text, /https:\/\/book\.example\/nodes\/0110\//);
});

test('the reader need not leave an address', async () => {
  assert.equal((await post({ ...good, email: '' })).status, 200);
  assert.ok(!('replyTo' in sent[0]));
});

test('the subject stays on one line', async () => {
  await post({ ...good, title: 'A\r\nBcc: x@y.example\u2028B' });
  assert.equal(sent[0].subject, 'Problem reported: A Bcc: x@y.example B');
});

test('wrong fields are refused', () => {
  const wrong = (change) => readReport({ ...good, ...change }).wrong;
  assert.equal(wrong({ message: '  ' }), 'message');
  assert.equal(wrong({ message: 'x'.repeat(MAX_MESSAGE + 1) }), 'message');
  assert.equal(wrong({ message: 'x'.repeat(MAX_MESSAGE) }), undefined);
  for (const email of ['nobody', 'a@b', 'a@b.example, c@d.example', 'a@b.example\nBcc: c@d.example']) assert.equal(wrong({ email }), 'email', email);
  for (const page of ['', '//evil.example', 'https://evil.example', '/a b']) assert.equal(wrong({ page }), 'page', page);
  assert.equal(readReport(null).wrong, 'request');
});

test('other sites, other methods and broken bodies are refused', async () => {
  await refused(await post(good, { origin: 'https://evil.example' }), 403, 'origin');
  await refused(await post(good, {}), 403, 'origin');
  await refused(await post('{'), 400, 'request');
  await refused(await post({ ...good, title: 'x'.repeat(40_000) }), 413, 'message');
  assert.equal((await worker.fetch(new Request(`${SITE}/api/report`), env)).status, 405);
});

test('the trap field, the bot check and the limits stop a report', async () => {
  assert.equal((await post({ ...good, website: 'http://spam.example' })).status, 200);
  assert.equal(sent.length, 0);
  await refused(await post({ ...good, token: undefined }), 403, 'check');
  verdict = { success: false, 'error-codes': ['timeout-or-duplicate'] };
  await refused(await post(good), 403, 'check');
  verdict = { success: true, hostname: 'evil.example', action: 'report' };
  await refused(await post(good), 403, 'check');
  env.PER_READER = { limit: async () => ({ success: false }) };
  await refused(await post(good), 429, 'busy');
});

test('a failure on our side says so, and the log holds nothing about the reader', async () => {
  env.EMAIL.send = async () => {
    throw Object.assign(new Error('no such reader@mail.example'), { code: 'E_DELIVERY_FAILED' });
  };
  await refused(await post(good), 502, 'unavailable');
  verdict = { success: false, 'error-codes': ['invalid-input-secret'] };
  await refused(await post(good), 502, 'unavailable');
  assert.doesNotMatch(JSON.stringify(console.error.mock.calls.map((c) => c.arguments)), /reader@/);
  delete env.REPORT_TO;
  await refused(await post(good), 503, 'unavailable');
});
