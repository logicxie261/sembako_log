import type {RecipientRecord} from '../types';

export function normalizeName(value: string): string {
  return String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function nameSearchKey(value: string): string {
  return normalizeName(value).replace(/[^A-Z0-9]/g, '');
}

export function matchesName(name: string, query: string): boolean {
  const nameNorm = normalizeName(name);
  const queryNorm = normalizeName(query);
  if (!queryNorm) return true;

  if (nameNorm.includes(queryNorm)) return true;
  if (nameSearchKey(name).includes(nameSearchKey(queryNorm))) return true;

  const tokens = queryNorm.split(' ').filter(Boolean);
  if (tokens.length > 1 && tokens.every((token) => token.length >= 2)) {
    return tokens.every((token) => nameNorm.includes(token));
  }
  return false;
}

export function findOfficialName(value: string, recipients: RecipientRecord[]): string {
  const key = normalizeName(value);
  if (!key) return '';
  const found = recipients.find((item) => normalizeName(item.name) === key);
  return found ? found.name : '';
}

export function findRecipientByName(
  value: string,
  recipients: RecipientRecord[],
  excludeId?: string
): RecipientRecord | null {
  const key = normalizeName(value);
  if (!key) return null;
  return (
    recipients.find((item) => item.id !== excludeId && normalizeName(item.name) === key) || null
  );
}

export function getNameSuggestions(
  query: string,
  recipients: RecipientRecord[]
): Array<{name: string; number: number}> {
  const qNorm = normalizeName(query);
  if (!qNorm) return [];
  if (findOfficialName(query, recipients)) return [];

  const numberById = new Map(recipients.map((item, idx) => [item.id, idx + 1]));
  const seen = new Set<string>();
  const unique: Array<{name: string; number: number}> = [];

  for (const item of recipients) {
    const key = normalizeName(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (matchesName(item.name, query)) {
      unique.push({
        name: item.name,
        number: numberById.get(item.id) || 0,
      });
    }
  }

  return unique
    .sort((a, b) => {
      const na = normalizeName(a.name);
      const nb = normalizeName(b.name);
      const rank = (n: string) => (n === qNorm ? 0 : n.startsWith(qNorm) ? 1 : 2);
      return rank(na) - rank(nb) || na.localeCompare(nb, 'id');
    })
    .slice(0, 50);
}
