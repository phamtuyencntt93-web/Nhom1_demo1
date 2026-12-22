import { expect, Locator, Page } from '@playwright/test';
import { env } from '../../config/env';
import { logger } from '../utils/logger';
import { HomePage } from './home.page';
import { BasePage } from './base.page';

export type SeatState = 'booked' | 'vip' | 'normal' | 'selected';

export class PurchasePage extends BasePage {
  readonly header: Locator;
  readonly logo: Locator;
  readonly bookButton: Locator;

  constructor(page: Page) {
    super(page);
    this.header = page.locator('header').first();
    this.logo = page.locator('header img').first();
    this.bookButton = page.getByText('ĐẶT VÉ', { exact: true }).filter({ visible: true }).first();
  }

  async open(path = env.protectedPath): Promise<void> {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
    await this.ensureLoaded();
  }

  private static chosenPath: string | undefined;

  private async satisfies(need: { normal: number; vip: number; booked: number }): Promise<boolean> {
    const states = await this.seatStates();
    const count = (k: SeatState): number => states.filter((x) => x === k).length;
    return count('normal') >= need.normal && count('vip') >= need.vip && count('booked') >= need.booked;
  }

  async openBest(opts: { normal?: number; vip?: number; booked?: number } = {}): Promise<string> {
    const need = { normal: opts.normal ?? 6, vip: opts.vip ?? 6, booked: opts.booked ?? 0 };
    const tried = new Set<string>();
    const attempt = async (path: string | undefined): Promise<boolean> => {
      if (!path || tried.has(path)) return false;
      tried.add(path);
      await this.openShowtime(path);
      if (await this.satisfies(need)) {
        PurchasePage.chosenPath = path;
        return true;
      }
      return false;
    };
    if (await attempt(PurchasePage.chosenPath)) return PurchasePage.chosenPath!;
    if (await attempt(env.protectedPath)) return env.protectedPath;
    const home = new HomePage(this.page);
    await home.open();
    await home.ensureScheduleLoaded();
    const brands = Math.min((await home.cinemaBrandNames()).length, 4);
    for (let b = 0; b < brands; b++) {
      await home.clickCinemaBrand(b);
      for (const [, href] of (await home.showtimes()).slice(0, 8)) {
        if (await attempt(href)) return href;
      }
    }
    logger.warn(`No showtime satisfies ${JSON.stringify(need)}; falling back to ${env.protectedPath}`);
    await this.openShowtime(env.protectedPath);
    return env.protectedPath;
  }

  async openShowtime(path: string): Promise<void> {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
    await this.ensureLoaded();
  }

  async ensureLoaded(timeout = 30_000): Promise<void> {
    try {
      await expect.poll(async () => (await this.seatCount()) > 0 && (await this.bookButton.isVisible()), { timeout }).toBe(true);
    } catch {
      logger.warn(`Purchase screen did not finish loading within ${timeout / 1000}s`);
    }
  }

  private static readonly SEATS = `
    const seats = () => Array.from(document.querySelectorAll('button')).filter(b => !b.closest('header')
      && /^(\\d{1,3}|X)$/.test(b.innerText.trim()) && !b.parentElement.querySelector('p'));`;

  private async seatsEval<T>(body: string, arg?: unknown): Promise<T> {
    const fn = new Function('arg', `${PurchasePage.SEATS} ${body}`) as (a: unknown) => T;
    return this.page.evaluate(fn as never, arg as never) as Promise<T>;
  }

  async isLoaded(): Promise<boolean> {
    return (await this.seatCount()) > 0;
  }

  async seatCount(): Promise<number> {
    return this.seatsEval<number>('return seats().length;');
  }

  async legendColors(): Promise<Record<string, string>> {
    return this.page.evaluate(() => {
      const map: Record<string, string> = {};
      document.querySelectorAll('p').forEach((p) => {
        const b = p.parentElement?.querySelector('button');
        if (b && !b.closest('header') && /^(đã đặt|thường|vip)$/i.test(p.innerText.trim())) map[p.innerText.trim()] = getComputedStyle(b).backgroundColor;
      });
      return map;
    });
  }

  async legendLabels(): Promise<Record<string, string>> {
    return this.page.evaluate(() => {
      const map: Record<string, string> = {};
      document.querySelectorAll('p').forEach((p) => {
        const b = p.parentElement?.querySelector('button');
        if (b && !b.closest('header') && /^(đã đặt|thường|vip)$/i.test(p.innerText.trim())) map[p.innerText.trim()] = b.innerText.trim();
      });
      return map;
    });
  }

  async seatStates(): Promise<SeatState[]> {
    return this.seatsEval<SeatState[]>(`
      const legend = {};
      document.querySelectorAll('p').forEach(p => { const b = p.parentElement && p.parentElement.querySelector('button');
        if (b && !b.closest('header')) { legend[p.innerText.trim().toLowerCase()] = getComputedStyle(b).backgroundColor; } });
      return seats().map(b => { const c = getComputedStyle(b).backgroundColor;
        if (b.innerText.trim() === 'X' || b.disabled) { return 'booked'; }
        if (c === legend['vip']) { return 'vip'; }
        if (c === legend['thường']) { return 'normal'; }
        return 'selected'; });`);
  }

  async seatLabels(): Promise<string[]> {
    return this.seatsEval<string[]>('return seats().map(b => b.innerText.trim());');
  }

  async findSeat(state: SeatState, skip = 0): Promise<number> {
    const states = await this.seatStates();
    let seen = 0;
    for (let i = 0; i < states.length; i++) {
      if (states[i] === state) {
        if (seen === skip) return i;
        seen++;
      }
    }
    return -1;
  }

  async findFreeSeat(skip = 0): Promise<number> {
    const states = await this.seatStates();
    const order = [...states.keys()].filter((i) => states[i] === 'normal').concat([...states.keys()].filter((i) => states[i] === 'vip'));
    return order[skip] ?? -1;
  }

  async waitForSeatState(index: number, state: SeatState, timeout = 5_000): Promise<boolean> {
    try {
      await expect.poll(async () => (await this.seatStates())[index], { timeout }).toBe(state);
      return true;
    } catch {
      return false;
    }
  }

  async clickSeat(index: number): Promise<void> {
    const before = (await this.seatStates())[index];
    await this.clickSeatRaw(index);
    try {
      await expect.poll(async () => (await this.seatStates())[index], { timeout: 3_000 }).not.toBe(before);
    } catch {
    }
  }

  private async clickSeatRaw(index: number): Promise<void> {
    await this.seatsEval<void>('const s = seats()[arg]; if (!s) { throw new Error("Seat #" + arg + " not found"); } s.scrollIntoView({block: "center"}); s.click();', index);
  }

  async seatColor(index: number): Promise<string> {
    return this.seatsEval<string>('return getComputedStyle(seats()[arg]).backgroundColor;', index);
  }

  async isSeatDisabled(index: number): Promise<boolean> {
    return this.seatsEval<boolean>("const b = seats()[arg]; return !!b && (b.disabled || b.getAttribute('aria-disabled') === 'true');", index);
  }

  async info(label: string): Promise<string> {
    return this.page.evaluate((l) => {
      const h = Array.from(document.querySelectorAll<HTMLElement>('h3')).find((e) => !e.closest('header') && e.innerText.trim() === l);
      const v = h?.nextElementSibling as HTMLElement | null;
      return v ? v.innerText.replace(/\s+/g, ' ').trim() : '';
    }, label);
  }

  selectedSeatsText(): Promise<string> {
    return this.info('Chọn:');
  }

  async totalText(): Promise<string> {
    return this.page.evaluate(() => {
      const p = Array.from(document.querySelectorAll<HTMLElement>('p')).find((e) => /VND/i.test(e.innerText) && !e.closest('header'));
      return p ? p.innerText.trim() : '';
    });
  }

  async total(): Promise<number> {
    const digits = (await this.totalText()).replace(/[^0-9]/g, '');
    return digits ? Number(digits) : 0;
  }

  async isBookButtonDisplayed(): Promise<boolean> {
    return this.bookButton.isVisible();
  }

  async clickBook(): Promise<void> {
    await this.notify.clearRecorded();
    await this.clickByText('ĐẶT VÉ');
  }

  async clickBookRepeatedly(times: number): Promise<void> {
    await this.notify.clearRecorded();
    await this.bookButton.evaluate((el, n) => { for (let i = 0; i < n; i++) ((el.closest('button') ?? el) as HTMLElement).click(); }, times);
  }

  async isHeaderDisplayed(): Promise<boolean> {
    return this.header.isVisible();
  }

  async isLogoDisplayed(): Promise<boolean> {
    return this.logo.isVisible();
  }
}
