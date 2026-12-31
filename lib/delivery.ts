export type DeliveryLocationInput = {
  zone: string;
  name: string;
  amount: number;
  active: number;
  sort: number;
};

export function validateDeliveryLocation(body: Record<string, unknown>, existing?: Record<string, unknown>) {
  const pick = (key: string, fallback: unknown) => (body[key] !== undefined ? body[key] : existing ? existing[key] : fallback);
  const zone = String(pick('zone', '')).trim();
  const name = String(pick('name', '')).trim();
  const amount = Math.round(Number(pick('amount', 0)));
  const active = pick('active', 1) ? 1 : 0;
  const sortRaw = Number(pick('sort', 0));
  const sort = Number.isFinite(sortRaw) ? Math.round(sortRaw) : 0;
  if (zone.length > 60) return { error: 'Enter a zone name of 60 characters or less.' };
  if (name.length < 2 || name.length > 80) return { error: 'Enter a delivery area name between 2 and 80 characters.' };
  if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) return { error: 'Enter a delivery charge in naira, for example 500.' };
  return { data: { zone, name, amount, active, sort } as DeliveryLocationInput };
}
