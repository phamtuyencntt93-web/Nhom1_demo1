export const norm = (text: string | null | undefined): string =>
  (text ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

export const includesText = (haystack: string[] | string, needle: string): boolean => {
  const n = norm(needle);
  return (Array.isArray(haystack) ? haystack : [haystack]).some((t) => norm(t).includes(n));
};

export const TECHNICAL_ERRORS = ['sqlstate', 'sql syntax', 'sql error', 'exception', 'stack trace', 'internal server error', 'cannot read prop', 'unexpected token'];
