const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const rateBuckets = new Map<string, number[]>();

type ContactPayload = {
  name?: unknown;
  email?: unknown;
  service?: unknown;
  timing?: unknown;
  readiness?: unknown;
  features?: unknown;
  budget?: unknown;
  website?: unknown;
  reference?: unknown;
  editable?: unknown;
  message?: unknown;
  companyFax?: unknown;
};

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > 500) {
    for (const [key, timestamps] of rateBuckets) {
      if (!timestamps.some((ts) => now - ts < RATE_WINDOW_MS)) rateBuckets.delete(key);
    }
  }
  return false;
}

export async function POST(request: Request) {
  let payload: ContactPayload;
  try {
    payload = (await request.json()) as ContactPayload;
  } catch {
    return Response.json({ ok: false, message: 'Invalid submission format.' }, { status: 400 });
  }

  if (cleanText(payload.companyFax, 120)) {
    return Response.json({ ok: true, filtered: true });
  }

  if (isRateLimited(clientIp(request))) {
    return Response.json(
      { ok: false, message: 'Too many submissions in a short window. Please wait a few minutes or open an email draft.' },
      { status: 429 },
    );
  }

  const name = cleanText(payload.name, 100);
  const email = cleanText(payload.email, 160);
  const service = cleanText(payload.service, 80);
  const timing = cleanText(payload.timing, 80);
  const message = cleanText(payload.message, 1200);
  const readiness = cleanText(payload.readiness, 80) || 'Open to discussion';
  const budget = cleanText(payload.budget, 60);
  const website = cleanText(payload.website, 240);
  const reference = cleanText(payload.reference, 120);
  const editable = Boolean(payload.editable);
  const features = Array.isArray(payload.features)
    ? payload.features
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 8)
    : [];

  if (!name) {
    return Response.json({ ok: false, message: 'Please enter your name before sending.' }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return Response.json({ ok: false, message: 'Please enter a valid reply email address.' }, { status: 400 });
  }
  if (!service || !timing) {
    return Response.json({ ok: false, message: 'Please select a service and target timeline.' }, { status: 400 });
  }
  if (!message) {
    return Response.json({ ok: false, message: 'Please describe your project goals before sending.' }, { status: 400 });
  }

  const mailerUrl = process.env.CONTACT_MAILER_URL;
  const mailerSecret = process.env.CONTACT_MAILER_SECRET;
  if (!mailerUrl || !mailerSecret) {
    return Response.json(
      {
        ok: false,
        pendingSetup: true,
        message: 'Direct email routing is finishing setup — click "Open email draft" or copy your brief below to send immediately.',
      },
      { status: 503 },
    );
  }

  const details: Array<[string, string]> = [
    ['Name', name],
    ['Reply email', email],
    ['Service', service],
    ['Ideal timing', timing],
    ['Project stage', readiness],
    ...(features.length ? [['Features', features.join(', ')] as [string, string]] : []),
    ...(budget ? [['Budget', budget] as [string, string]] : []),
    ...(website ? [['Current website', website] as [string, string]] : []),
    ...(reference ? [['Reference direction', reference] as [string, string]] : []),
    ...(editable ? [['Editable website', 'Requested'] as [string, string]] : []),
  ];

  const subject = `Project inquiry: ${service} — ${name}`;
  const text = [
    'New project brief from vincealvarez.site',
    '',
    details.map(([label, value]) => `${label}: ${value}`).join('\n'),
    '',
    'Project goals:',
    message,
  ].join('\n');

  const htmlRows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #1e2d3d;color:#8ba4bc;font-size:13px;vertical-align:top;width:160px;">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #1e2d3d;color:#f4f7fb;font-size:14px;">${escapeHtml(value)}</td></tr>`,
    )
    .join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#071018;color:#f4f7fb;padding:24px;border-radius:10px;border:1px solid #26394d;max-width:640px;">
      <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#7dd3fc;">vincealvarez.site // Project Brief</p>
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#ffffff;">${escapeHtml(subject)}</h1>
      <table style="width:100%;border-collapse:collapse;background:#0d1722;border-radius:8px;overflow:hidden;">
        ${htmlRows}
      </table>
      <div style="margin-top:16px;padding:14px;background:#0d1722;border-radius:8px;border:1px solid #1e2d3d;">
        <p style="margin:0 0 6px;font-size:12px;color:#8ba4bc;">Project goals</p>
        <p style="margin:0;white-space:pre-wrap;font-size:14px;line-height:1.55;color:#f4f7fb;">${escapeHtml(message)}</p>
      </div>
    </div>
  `.trim();

  try {
    const mailerResponse = await fetch(mailerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mailerSecret}`,
      },
      body: JSON.stringify({ name, email, subject, text, html }),
      signal: AbortSignal.timeout(10000),
    });

    const data = (await mailerResponse.json().catch(() => null)) as
      | { ok?: boolean; messageId?: string | null; pendingSetup?: boolean; code?: string; error?: string }
      | null;

    if (mailerResponse.ok && data?.ok) {
      return Response.json({ ok: true, messageId: data.messageId ?? null });
    }

    if (mailerResponse.status === 503 || data?.pendingSetup) {
      return Response.json(
        {
          ok: false,
          pendingSetup: true,
          code: data?.code,
          message: 'Direct email routing is finishing setup — click "Open email draft" or copy your brief below to send immediately.',
        },
        { status: 503 },
      );
    }

    return Response.json(
      {
        ok: false,
        message: 'Could not deliver the brief automatically — click "Open email draft" or copy your brief below.',
      },
      { status: 502 },
    );
  } catch {
    return Response.json(
      {
        ok: false,
        message: 'Connection timed out while sending — click "Open email draft" or copy your brief below.',
      },
      { status: 502 },
    );
  }
}
