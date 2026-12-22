import { expect, Locator, Page } from '@playwright/test';
import { env } from '../../config/env';
import { NotificationComponent } from '../components/notification.component';
import { norm, TECHNICAL_ERRORS } from '../utils/text';

export interface Outcome {
  notices: string[];
  fieldErrors: string[];
}

export abstract class BasePage {
  readonly notify: NotificationComponent;

  constructor(protected readonly page: Page) {
    this.notify = new NotificationComponent(page);
  }

  protected formControl(field: Locator): Locator {
    return this.page.locator('.MuiFormControl-root').filter({ has: field });
  }

  fieldError(field: Locator): Locator {
    return this.formControl(field).locator('.MuiFormHelperText-root');
  }

  fieldLabel(field: Locator): Locator {
    return this.formControl(field).locator('label');
  }

  protected eyeOf(field: Locator): Locator {
    return this.formControl(field).locator('button, svg').first();
  }

  async typeInto(field: Locator, value: string): Promise<void> {
    await field.fill(value);
  }

  async expectFieldError(field: Locator, expected?: string | string[]): Promise<void> {
    const error = this.fieldError(field);
    const poll = expect.poll(async () => norm((await error.allInnerTexts()).join(' ')), {
      timeout: env.timeouts.expect,
      message: `Validation under field, expected: ${expected ?? '(any message)'}`,
    });
    if (Array.isArray(expected)) {
      const wanted = expected.map(norm);
      await expect.poll(async () => { const t = norm((await error.allInnerTexts()).join(' ')); return wanted.some((w) => t.includes(w)); }, { timeout: env.timeouts.expect, message: `Validation phải chứa một trong: ${expected.join(' | ')}` }).toBe(true);
    } else if (expected) await poll.toContain(norm(expected));
    else await poll.not.toBe('');
  }

  async expectNoFieldError(field: Locator): Promise<void> {
    await expect(this.fieldError(field).filter({ hasText: /\S/ })).toHaveCount(0);
  }

  async visibleFieldErrors(): Promise<string[]> {
    const texts = await this.page.locator('.MuiFormHelperText-root').allInnerTexts();
    return texts.map((t) => t.trim()).filter(Boolean);
  }

  async snapshot(): Promise<Outcome> {
    return { notices: await this.notify.allTexts(), fieldErrors: await this.visibleFieldErrors() };
  }

  async waitForOutcome(timeout = env.timeouts.notification): Promise<Outcome> {
    let last: Outcome = { notices: [], fieldErrors: [] };
    try {
      await expect
        .poll(async () => {
          last = await this.snapshot();
          return last.notices.length + last.fieldErrors.length;
        }, { timeout })
        .toBeGreaterThan(0);
    } catch {
    }
    return last;
  }

  async isUnobstructed(target: Locator): Promise<boolean> {
    return target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!top && (el.contains(top) || top.contains(el));
    });
  }

  async hasHorizontalOverflow(): Promise<boolean> {
    return this.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  }

  async tabOrder(controls: Record<string, Locator>): Promise<string[]> {
    const names = Object.keys(controls);
    const visited: string[] = [];
    await controls[names[0]].focus();
    visited.push(names[0]);
    for (const name of names.slice(1)) {
      let reached = false;
      for (let i = 0; i < 3 && !reached; i++) {
        await this.page.keyboard.press('Tab');
        reached = await controls[name].evaluate((el) => el === document.activeElement);
      }
      if (reached) visited.push(name);
    }
    return visited;
  }

  async pasteInto(field: Locator, text: string): Promise<void> {
    await field.focus();
    await this.page.evaluate((t) => document.execCommand('insertText', false, t), text);
  }

  async activeTag(): Promise<string> {
    return this.page.evaluate(() => document.activeElement?.tagName.toLowerCase() ?? 'none');
  }

  async hasAuthData(): Promise<boolean> {
    const inStorage = await this.page.evaluate(() => {
      const keys = [...Object.keys(localStorage), ...Object.keys(sessionStorage)];
      return keys.some((k) => /token|user|credential|auth/i.test(k) && (localStorage.getItem(k) || sessionStorage.getItem(k)));
    });
    const cookies = await this.page.context().cookies();
    return Boolean(inStorage) || cookies.some((c) => /token|user|auth|session/i.test(c.name) && c.value !== '');
  }

  async clearAuthData(): Promise<void> {
    await this.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await this.page.context().clearCookies();
  }

  async bodyText(): Promise<string> {
    return this.page.locator('body').innerText();
  }

  async scrollToTop(): Promise<void> {
    await this.page.evaluate(() => window.scrollTo(0, 0));
  }

  async scrollToBottom(): Promise<void> {
    await this.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  }

  async scrollBy(pixels: number): Promise<void> {
    await this.page.evaluate((y) => window.scrollBy(0, y), pixels);
  }

  async scrollY(): Promise<number> {
    return this.page.evaluate(() => Math.round(window.scrollY));
  }

  async scrollHeight(): Promise<number> {
    return this.page.evaluate(() => document.documentElement.scrollHeight);
  }

  async imageCount(): Promise<number> {
    return this.page.evaluate(() => document.images.length);
  }

  async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
  }

  async hasHorizontalScrollbar(): Promise<boolean> {
    return this.hasHorizontalOverflow();
  }

  textElement(text: string | RegExp, root?: string): Locator {
    return this.page.locator(root ?? 'body').getByText(text).filter({ visible: true }).first();
  }

  async isTextDisplayed(text: string | RegExp, root?: string, timeout = 5_000): Promise<boolean> {
    try {
      await expect(this.textElement(text, root)).toBeVisible({ timeout });
      return true;
    } catch {
      return false;
    }
  }

  async clickByText(text: string | RegExp, root?: string): Promise<void> {
    const target = this.textElement(text, root);
    await expect(target, `Phần tử có text "${text}"`).toBeVisible({ timeout: env.timeouts.action });
    await target.scrollIntoViewIfNeeded();
    try {
      await target.click({ timeout: 5_000 });
    } catch {
      await target.evaluate((el) => (el as HTMLElement).click());
    }
  }

  async tabThrough(times: number): Promise<string[]> {
    const focused: string[] = [];
    for (let i = 0; i < times; i++) {
      await this.page.keyboard.press('Tab');
      focused.push(await this.page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        return e ? `${e.tagName.toLowerCase()}|${e.getAttribute('href')}|${(e.innerText || '').trim()}` : 'none';
      }));
    }
    return focused;
  }

  async expectNoTechnicalError(): Promise<void> {
    const text = norm(await this.bodyText());
    expect(text.length, 'Trang không được để trắng').toBeGreaterThan(0);
    for (const keyword of TECHNICAL_ERRORS) expect(text, `Lộ lỗi kỹ thuật "${keyword}"`).not.toContain(keyword);
  }

  async waitOpened(urlBefore: string, pagesBefore: number, timeout = 8_000): Promise<Page | null> {
    const context = this.page.context();
    try {
      await expect.poll(() => context.pages().length > pagesBefore || this.page.url() !== urlBefore, { timeout }).toBe(true);
    } catch {
      return null;
    }
    return context.pages().length > pagesBefore ? context.pages()[context.pages().length - 1] : this.page;
  }
}
