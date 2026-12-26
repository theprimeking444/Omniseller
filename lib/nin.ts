// NIN verifier. When a provider is set in the environment, this checks the NIN
// and the name against the provider. With no provider set, an admin checks the
// NIN and ID photo by hand.

export type NinResult = {
  status: 'verified' | 'pending' | 'failed';
  message: string;
  name?: string;
};

function normalName(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function namesMatch(entered: string, returned: string): boolean {
  const a = normalName(entered);
  const b = normalName(returned);
  if (!a.length || !b.length) return false;
  const aInB = a.every((w) => b.includes(w));
  const bInA = b.every((w) => a.includes(w));
  return aInB || bInA;
}

export function ninProviderReady(): boolean {
  return Boolean((process.env.NIN_VERIFY_URL || '').trim() && (process.env.NIN_VERIFY_KEY || '').trim());
}

export async function verifyNin(nin: string, fullName: string): Promise<NinResult> {
  const url = (process.env.NIN_VERIFY_URL || '').trim();
  const key = (process.env.NIN_VERIFY_KEY || '').trim();
  if (!url || !key) {
    return {
      status: 'pending',
      message: 'Automatic NIN check is not set up yet. An admin will check your NIN and ID photo by hand.',
    };
  }

  const header = (process.env.NIN_VERIFY_HEADER || 'Authorization').trim();
  const scheme = process.env.NIN_VERIFY_SCHEME ?? 'Bearer ';
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  headers[header] = header.toLowerCase() === 'authorization' ? `${scheme}${key}` : key;

  try {
    const target = url.includes('{nin}') ? url.replace('{nin}', encodeURIComponent(nin)) : url;
    const init: RequestInit = url.includes('{nin}')
      ? { method: 'GET', headers }
      : { method: 'POST', headers, body: JSON.stringify({ nin }) };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(target, { ...init, signal: controller.signal });
    clearTimeout(timer);
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      console.error('NIN verify error', res.status, data);
      return { status: 'failed', message: 'We could not verify that NIN. Check the number and try again, or an admin will check it by hand.' };
    }

    // Providers put the person inside data, data.data or the top level.
    const wrap = (data.data && typeof data.data === 'object' ? data.data : data) as Record<string, unknown>;
    const inner = (wrap.data && typeof wrap.data === 'object' ? wrap.data : wrap) as Record<string, unknown>;
    const pick = (...keys: string[]) => {
      for (const src of [inner, wrap]) {
        for (const k of keys) {
          const v = src[k];
          if (typeof v === 'string' && v.trim()) return v.trim();
        }
      }
      return '';
    };
    const first = pick('firstName', 'firstname', 'first_name', 'givenName', 'given_name');
    const last = pick('lastName', 'lastname', 'last_name', 'surname', 'surName');
    const middle = pick('middleName', 'middlename', 'middle_name');
    const full = pick('fullName', 'fullname', 'full_name', 'name') || [first, middle, last].filter(Boolean).join(' ');
    if (!full) {
      return { status: 'failed', message: 'The NIN check did not return a name. An admin will check your NIN by hand.' };
    }
    if (!namesMatch(fullName, full)) {
      return { status: 'failed', message: `The name on your NIN does not match the name you entered. Check the spelling.`, name: full };
    }
    return { status: 'verified', message: 'Your NIN is verified.', name: full };
  } catch (error) {
    console.error('NIN verify error', error);
    return { status: 'pending', message: 'The NIN check did not answer in time. An admin will check your NIN by hand.' };
  }
}
