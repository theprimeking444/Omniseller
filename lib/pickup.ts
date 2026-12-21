const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validatePickup(body: Record<string, unknown>, existing?: Record<string, unknown>) {
  const pick = (key: string, fallback: unknown) => (body[key] !== undefined ? body[key] : existing ? existing[key] : fallback);
  const name = String(pick('name', '')).trim();
  const address = String(pick('address', '')).trim();
  const weekday_label = String(pick('weekday_label', 'Monday to Friday')).trim();
  const weekday_open = String(pick('weekday_open', '10:00'));
  const weekday_close = String(pick('weekday_close', '18:00'));
  const saturday_label = String(pick('saturday_label', 'Saturday')).trim();
  const saturday_open = String(pick('saturday_open', '10:00'));
  const saturday_close = String(pick('saturday_close', '16:00'));
  const active = pick('active', 1) ? 1 : 0;
  const sort = Number.isFinite(Number(pick('sort', 0))) ? Math.round(Number(pick('sort', 0))) : 0;
  if (name.length < 3 || name.length > 60) return { error: 'Enter a pickup point name between 3 and 60 characters.' };
  if (address.length < 5 || address.length > 200) return { error: 'Enter the full pickup address.' };
  for (const t of [weekday_open, weekday_close, saturday_open, saturday_close]) {
    if (!TIME.test(t)) return { error: 'Enter opening and closing times in 24-hour format, for example 10:00 or 18:00.' };
  }
  if (weekday_open >= weekday_close) return { error: 'The weekday closing time must be after the opening time.' };
  if (saturday_open >= saturday_close) return { error: 'The Saturday closing time must be after the opening time.' };
  return { data: { name, address, weekday_label, weekday_open, weekday_close, saturday_label, saturday_open, saturday_close, active, sort } };
}
