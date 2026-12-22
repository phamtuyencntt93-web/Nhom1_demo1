import { DataGenerator as G } from './data-generator';

const TOKEN = /\{(unique|uniqueEmail|spaces|randchar|repeat:[^:}]+:\d+|emailLen:\d+)\}/g;

export function resolve(raw: string): string {
  return raw.replace(TOKEN, (_m, token: string) => {
    if (token === 'unique') return G.uniqueId();
    if (token === 'uniqueEmail') return G.uniqueEmail();
    if (token === 'spaces') return G.randomSpaces();
    if (token === 'randchar') return G.randomChar();
    const [kind, a, b] = token.split(':');
    if (kind === 'repeat') return G.repeat(a, Number(b));
    if (kind === 'emailLen') return G.longEmail(Number(a));
    throw new Error(`Unknown data token: ${token}`);
  });
}
