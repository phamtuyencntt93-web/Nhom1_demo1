import { expect, Locator, Page } from '@playwright/test';
import { env } from '../../config/env';
import { includesText, norm } from '../utils/text';

export const NOTIFICATION_SELECTOR = '.swal2-popup, .MuiAlert-root, .MuiSnackbar-root, [role="alert"]';

export async function installNotificationRecorder(page: Page): Promise<void> {
  await page.addInitScript((selector: string) => {
    const w = window as unknown as { __notes: string[] };
    w.__notes = [];
    const record = (): void => {
      document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        const text = (el.innerText || '').trim();
        if (text && !w.__notes.includes(text)) w.__notes.push(text);
      });
    };
    new MutationObserver(record).observe(document, { childList: true, subtree: true, characterData: true });
  }, NOTIFICATION_SELECTOR);
}

export class NotificationComponent {
  readonly any: Locator;
  readonly popup: Locator;
  readonly title: Locator;
  readonly content: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;
  readonly denyButton: Locator;
  readonly icon: Locator;
  readonly container: Locator;

  constructor(private readonly page: Page) {
    this.any = page.locator(NOTIFICATION_SELECTOR);
    this.popup = page.locator('.swal2-popup');
    this.title = page.locator('#swal2-title');
    this.content = page.locator('#swal2-html-container');
    this.confirmButton = page.locator('.swal2-confirm');
    this.cancelButton = page.locator('.swal2-cancel');
    this.denyButton = page.locator('.swal2-deny');
    this.icon = page.locator('.swal2-icon');
    this.container = page.locator('.swal2-container');
  }

  async recorded(): Promise<string[]> {
    return this.page.evaluate(() => (window as unknown as { __notes?: string[] }).__notes ?? []);
  }

  async clearRecorded(): Promise<void> {
    await this.page.evaluate(() => { (window as unknown as { __notes: string[] }).__notes = []; });
  }

  async allTexts(): Promise<string[]> {
    const visible = (await this.any.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    return [...new Set([...visible, ...(await this.recorded())])];
  }

  async contains(text: string): Promise<boolean> {
    return includesText(await this.allTexts(), text);
  }

  async waitForText(text: string, timeout = env.timeouts.notification): Promise<boolean> {
    try {
      await expect.poll(() => this.contains(text), { timeout, message: `Notification "${text}"` }).toBe(true);
      return true;
    } catch {
      return false;
    }
  }

  async expectText(text: string, timeout = env.timeouts.notification): Promise<void> {
    const ok = await this.waitForText(text, timeout);
    expect(ok, `Expected notification "${text}", actual: ${JSON.stringify(await this.allTexts())}`).toBe(true);
  }

  async expectNoText(text: string): Promise<void> {
    expect(await this.contains(text), `Unexpected notification "${text}", actual: ${JSON.stringify(await this.allTexts())}`).toBe(false);
  }

  async deny(): Promise<void> {
    await this.denyButton.click();
  }

  async confirmRepeatedly(times: number): Promise<void> {
    await this.clearRecorded();
    await this.confirmButton.first().evaluate((el, n) => { for (let i = 0; i < n; i++) (el as HTMLElement).click(); }, times);
  }

  async message(): Promise<string> {
    return (await this.any.allInnerTexts()).map((t) => t.trim()).filter(Boolean).join('\n');
  }

  async isVisible(timeoutSeconds = 5): Promise<boolean> {
    try {
      await expect(this.any.first()).toBeVisible({ timeout: timeoutSeconds * 1000 });
      return true;
    } catch {
      return false;
    }
  }

  async isClosed(timeout = env.timeouts.action): Promise<boolean> {
    try {
      await expect(this.popup).toBeHidden({ timeout });
      return true;
    } catch {
      return false;
    }
  }

  async confirm(): Promise<void> {
    await this.confirmButton.click();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }

  async closeIfPresent(): Promise<void> {
    if (!(await this.popup.first().isVisible())) return;
    if (await this.confirmButton.first().isVisible()) {
      await this.confirmButton.first().click({ timeout: 2_000 }).catch(() => undefined);
    }
    await expect(this.popup).toBeHidden({ timeout: env.timeouts.notification });
  }

  async clickOutside(): Promise<void> {
    await this.page.mouse.click(5, 5);
  }

  async hoverStyle(button: Locator): Promise<string> {
    return button.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.backgroundImage, s.boxShadow, s.transform, s.filter, s.cursor].join('|');
    });
  }

  async isUnobstructed(target: Locator): Promise<boolean> {
    return target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!top && (el.contains(top) || top.contains(el));
    });
  }

  normalizedContent = async (): Promise<string> => norm(await this.popup.first().innerText());
}
