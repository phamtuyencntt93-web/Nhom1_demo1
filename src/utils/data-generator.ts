import { randomUUID } from 'crypto';

export const DataGenerator = {
  uniqueId: (): string => randomUUID().replace(/-/g, '').substring(0, 12),
  uniqueAccount: (): string => `auto${DataGenerator.uniqueId()}`,
  uniqueEmail: (): string => `auto${DataGenerator.uniqueId()}@example.com`,
  randomChar: (): string => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
  randomSpaces: (): string => ' '.repeat(5 + Math.floor(Math.random() * 76)),
  repeat: (text: string, times: number): string => text.repeat(times),
  longEmail: (minLength: number): string => {
    let email = `${'a'.repeat(52)}${DataGenerator.uniqueId()}@`;
    while (email.length < minLength) email += `${'b'.repeat(60)}.`;
    return `${email}com`;
  },
};
