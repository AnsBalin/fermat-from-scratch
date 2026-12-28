// Receives the site's "Report a problem" form and emails the report. Runs on Cloudflare Workers, on the
// same address as the site (`/api/report`). Setup, settings and deployment: README.md in this folder.

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_BODY = 32_000; // bytes; the longest message with every character escaped fits well inside
export const MAX_MESSAGE = 4000;

const reply = (status, error) =>
  new Response(JSON.stringify(error ? { ok: false, error } : { ok: true }), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/** One line of plain text: subject lines and headers must not take a line break from outside. */
const line = (value, max) => (typeof value === 'string' ? value : '').replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').trim().slice(0, max);

/** The report in a request body, or the name of the field that is wrong. */
export function readReport(data) {
  if (!data || typeof data !== 'object') return { wrong: 'request' };
  const message = (typeof data.message === 'string' ? data.message : '').replace(/\r\n?/g, '\n').trim();
  if (!message || message.length > MAX_MESSAGE) return { wrong: 'message' };
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  if (email && (email.length > 254 || !/^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[^\s@<>()",;:\\[\]]+$/.test(email))) return { wrong: 'email' };
  const page = line(data.page, 300);
  if (!/^\/(?!\/)[\w\-./?=&%#]*$/.test(page)) return { wrong: 'page' };
  return { report: { message, email, page, title: line(data.title, 200) } };
}

export function writeEmail({ message, email, page, title }, { site, to, from }) {
  return {
    to,
    from: { email: from, name: 'Problem reports' },
    ...(email && { replyTo: email }),
    subject: `Problem reported: ${title || page}`,
    text: [
      message,
      '',
      '--',
      `Page: ${title || 'untitled'}`,
      `Link: ${site}${page}`,
      email ? `From: ${email} (reply to this email to answer them)` : 'From: a reader who left no address',
    ].join('\n'),
  };
}

async function isPerson(token, ip, env) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const response = await fetch(SITEVERIFY, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
  });
  const result = await response.json();
  if (result.success) return result.hostname === new URL(env.SITE).hostname && result.action === 'report';
  const errors = result['error-codes'] ?? [];
  // Our own mistake or Cloudflare's, not the reader's.
  if (errors.some((e) => /secret|internal-error|bad-request/.test(e))) throw new Error(`siteverify: ${errors.join(', ')}`);
  return false;
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
    if (request.headers.get('origin') !== env.SITE) return reply(403, 'origin');
    if (!env.REPORT_TO || !env.TURNSTILE_SECRET) {
      console.error('REPORT_TO or TURNSTILE_SECRET is not set');
      return reply(503, 'unavailable');
    }

    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const limits = await Promise.all([env.PER_READER.limit({ key: ip }), env.OVERALL.limit({ key: 'all' })]);
    if (limits.some((l) => !l.success)) return reply(429, 'busy');

    if (Number(request.headers.get('content-length')) > MAX_BODY) return reply(413, 'message');
    const body = await request.text();
    if (body.length > MAX_BODY) return reply(413, 'message');
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return reply(400, 'request');
    }
    // The trap: a field that readers can't see. A program that fills it in is told that all went well.
    if (data?.website) return reply(200);
    const { report, wrong } = readReport(data);
    if (wrong) return reply(400, wrong);

    try {
      if (!(await isPerson(data.token, ip, env))) return reply(403, 'check');
      await env.EMAIL.send(writeEmail(report, { site: env.SITE, to: env.REPORT_TO, from: env.REPORT_FROM }));
    } catch (e) {
      // The log gets the reason only, never the report or an address.
      console.error('report not sent:', e?.code ?? (/^siteverify/.test(e?.message) ? e.message : e?.name));
      return reply(502, 'unavailable');
    }
    return reply(200);
  },
};
