import { Page } from '@playwright/test';
import { TECHNICAL_ERRORS } from './text';

export function trackRequests(page: Page, pattern: RegExp, method = 'POST'): string[] {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (['xhr', 'fetch'].includes(r.resourceType()) && r.method() === method && pattern.test(r.url())) urls.push(r.url());
  });
  return urls;
}

export interface ServerErrorTracker {
  errors(): Promise<string[]>;
}

export function trackServerErrors(page: Page): ServerErrorTracker {
  const pending: Promise<string | null>[] = [];
  page.on('response', (r) => {
    if (r.status() < 500) return;
    pending.push(
      r.body().then((buffer) => {
        const body = buffer.toString('utf8');
        let businessMessage = false;
        try {
          const json = JSON.parse(body) as { content?: unknown };
          businessMessage = typeof json.content === 'string' && json.content.trim() !== '';
        } catch {
          businessMessage = body.trim().length > 0 && body.length < 200 && !body.trim().startsWith('<');
        }
        const technical = TECHNICAL_ERRORS.some((k) => body.toLowerCase().includes(k));
        return businessMessage && !technical ? null : `${r.status()} ${r.url()} :: ${body.slice(0, 120)}`;
      }).catch(() => `${r.status()} ${r.url()}`),
    );
  });
  return { errors: async () => (await Promise.all(pending)).filter((e): e is string => e !== null) };
}

export function trackDialogs(page: Page): string[] {
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    d.dismiss().catch(() => undefined);
  });
  return dialogs;
}

export const REGISTER_API = /DangKy|signup|register/i;
export const LOGIN_API = /DangNhap|signin|login/i;
