import { expect, Locator, Page } from '@playwright/test';
import { TopNavigationComponent } from '../components/top-navigation.component';
import { logger } from '../utils/logger';
import { BasePage } from './base.page';

export const DROPDOWN = { MOVIE: 0, CINEMA: 1, SHOWTIME: 2 } as const;
const CINEMA_ROOT = '#cumRap + div';

export type MovieCard = { href: string; title: string; badge: string; description: string; hasPoster: boolean };

export class HomePage extends BasePage {
  readonly nav: TopNavigationComponent;
  readonly header: Locator;
  readonly footer: Locator;
  readonly logo: Locator;
  readonly selects: Locator;
  readonly searchButton: Locator;
  readonly nativeDialogs: string[] = [];

  constructor(page: Page) {
    super(page);
    this.nav = new TopNavigationComponent(page);
    this.header = page.locator('header').first();
    this.footer = page.locator('footer').first();
    this.logo = page.locator('header img').first();
    this.selects = page.locator('#homeTool select');
    this.searchButton = page.locator('#homeTool button').first();
    page.on('dialog', (d) => {
      this.nativeDialogs.push(d.message() || '(native alert)');
      d.accept().catch(() => undefined);
    });
  }

  async open(): Promise<void> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await this.page.goto('/', { waitUntil: 'domcontentloaded' });
        return;
      } catch (error) {
        logger.warn(`Cannot open home page (attempt ${attempt}/3): ${String(error).split('\n')[0]}`);
        if (attempt === 3) throw error;
      }
    }
  }

  async ensureLoaded(timeout = 30_000): Promise<void> {
    try {
      await expect
        .poll(async () => (await this.selects.count()) >= 3 && (await this.selects.first().locator('option').count()) > 1, { timeout })
        .toBe(true);
    } catch {
      logger.warn(`Home page data did not finish loading within ${timeout / 1000}s`);
    }
  }

  async ensureScheduleLoaded(timeout = 30_000): Promise<void> {
    await this.ensureLoaded();
    try {
      await expect
        .poll(async () => (await this.page.locator(`${CINEMA_ROOT} [role="tab"]`).count()) > 0 && (await this.page.locator(`${CINEMA_ROOT} a[href^="/purchase/"]`).count()) > 0, { timeout })
        .toBe(true);
    } catch {
      logger.warn('Cinema schedule did not finish loading');
    }
  }

  async isHeaderDisplayed(): Promise<boolean> {
    return this.header.isVisible();
  }

  async isLogoDisplayed(): Promise<boolean> {
    return this.logo.isVisible();
  }

  async isLogoLoaded(): Promise<boolean> {
    return this.logo.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0);
  }

  async clickLogo(): Promise<void> {
    await this.logo.click();
  }

  async isMenuDisplayed(menu: string): Promise<boolean> {
    return this.isTextDisplayed(menu, 'header');
  }

  async clickMenu(menu: string): Promise<void> {
    await this.ensureLoaded();
    await this.clickByText(menu, 'header');
  }

  async isSearchBarDisplayed(): Promise<boolean> {
    await this.ensureLoaded();
    if ((await this.selects.count()) < 3) return false;
    for (let i = 0; i < 3; i++) if (!(await this.selects.nth(i).isVisible())) return false;
    return this.searchButton.isVisible();
  }

  async dropdownText(index: number): Promise<string> {
    await this.ensureLoaded();
    return this.selects.nth(index).evaluate((el) => {
      const s = el as HTMLSelectElement;
      return (s.options[s.selectedIndex]?.text ?? '').trim();
    });
  }

  async isDropdownDisabled(index: number): Promise<boolean> {
    await this.ensureLoaded();
    const select = this.selects.nth(index);
    return !(await select.isEnabled()) || (await select.locator('option').count()) <= 1;
  }

  async optionTexts(index: number): Promise<string[]> {
    await this.ensureLoaded();
    try {
      await expect.poll(async () => (await this.selects.nth(index).locator('option').count()) > 1, { timeout: 5_000 }).toBe(true);
    } catch {
    }
    const all = await this.selects.nth(index).locator('option').allInnerTexts();
    return all.slice(1).map((t) => t.trim());
  }

  async selectOption(index: number, text?: string): Promise<string> {
    const texts = await this.optionTexts(index);
    if (texts.length === 0) throw new Error(`Dropdown #${index} has no options to choose`);
    let pick = 0;
    if (text) {
      const found = texts.findIndex((t) => t.toLowerCase().includes(text.toLowerCase()));
      if (found >= 0) pick = found;
    }
    await this.selects.nth(index).selectOption({ index: pick + 1 });
    return texts[pick];
  }

  async selectFirstOption(index: number): Promise<string> {
    return this.selectOption(index);
  }

  async clickSearchButton(): Promise<void> {
    await this.ensureLoaded();
    await this.notify.clearRecorded();
    this.nativeDialogs.length = 0;
    await this.searchButton.click();
  }

  async waitForNotification(timeoutSeconds: number): Promise<string> {
    let message = '';
    try {
      await expect
        .poll(async () => {
          if (this.nativeDialogs.length) message = this.nativeDialogs.join(' | ');
          else message = (await this.notify.recorded()).join(' | ');
          return message.length;
        }, { timeout: timeoutSeconds * 1000 })
        .toBeGreaterThan(0);
    } catch {
      return '';
    }
    return message;
  }

  async movieCards(): Promise<MovieCard[]> {
    await this.ensureLoaded();
    return this.page.evaluate(() => {
      const seen = new Set<string>();
      const rows: { href: string; title: string; badge: string; description: string; hasPoster: boolean }[] = [];
      document.querySelectorAll<HTMLAnchorElement>("#lichChieu a[href^='/detail/']").forEach((a) => {
        const href = a.getAttribute('href') ?? '';
        if (seen.has(href)) return;
        const badge = Array.from(a.querySelectorAll('span')).map((x) => (x as HTMLElement).innerText.trim()).find((t) => /^(P|K|T\d+|C\d+)$/.test(t)) || '';
        const desc = a.querySelector('h4');
        const img = a.querySelector('img');
        if (!desc && !badge) return;
        seen.add(href);
        const own = (e: Element | null): string => (e ? Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : '');
        const title = Array.from(a.querySelectorAll('div')).map(own).find((x) => x.length > 0) || '';
        rows.push({ href, title, badge, description: desc ? (desc as HTMLElement).innerText.trim() : '', hasPoster: !!img });
      });
      return rows;
    });
  }

  async movieCardLinks(): Promise<string[]> {
    await this.ensureLoaded();
    return this.page.evaluate(() => Array.from(new Set(Array.from(document.querySelectorAll("#lichChieu a[href^='/detail/']")).map((a) => a.getAttribute('href') ?? ''))));
  }

  private movieCardLocator(index: number): Locator {
    return this.page.locator("#lichChieu a[href^='/detail/']").filter({ has: this.page.locator('h4') }).nth(index);
  }

  async clickMovieCard(index: number): Promise<void> {
    await this.ensureLoaded();
    const card = this.movieCardLocator(index);
    await card.scrollIntoViewIfNeeded();
    await card.evaluate((el) => (el as HTMLElement).click());
  }

  async clickMovieBuyButton(index: number): Promise<void> {
    await this.ensureLoaded();
    const buy = this.page.locator("#lichChieu a[href^='/detail/']").filter({ hasText: /^\s*MUA VÉ\s*$/i }).nth(index);
    await buy.scrollIntoViewIfNeeded();
    await buy.evaluate((el) => (el as HTMLElement).click());
  }

  private get indicators(): Locator {
    return this.page.locator("#lichChieu button[class*='MuiIconButton-sizeSmall']");
  }

  async movieIndicatorCount(): Promise<number> {
    await this.ensureLoaded();
    return this.indicators.count();
  }

  async clickMovieIndicator(index: number): Promise<void> {
    await this.ensureLoaded();
    await this.indicators.nth(index).evaluate((el) => (el as HTMLElement).click());
  }

  async movieListSignature(): Promise<string> {
    return (await this.movieCardLinks()).join('|');
  }

  async activeMovieIndicator(): Promise<number> {
    await this.ensureLoaded();
    return this.page.evaluate(() => {
      const dots = Array.from(document.querySelectorAll("#lichChieu button[class*='MuiIconButton-sizeSmall']"));
      const norm = (d: Element) => String(d.className).replace(/\s+/g, ' ').trim();
      const counts: Record<string, number> = {};
      dots.forEach((d) => { counts[norm(d)] = (counts[norm(d)] || 0) + 1; });
      return dots.findIndex((d) => counts[norm(d)] === 1);
    });
  }

  async movieImageProblems(): Promise<string[]> {
    await this.ensureLoaded();
    return this.imageProblems('#lichChieu img', { ignoreAlt: 'video-button' });
  }

  async countMovieDescriptionOverflows(): Promise<number> {
    await this.ensureLoaded();
    return this.page.evaluate(() => Array.from(document.querySelectorAll('#lichChieu a h4')).filter((e) => e.scrollWidth > e.clientWidth + 2).length);
  }

  protected async imageProblems(selector: string, opts: { ignoreAlt?: string; visibleOnly?: boolean; label?: 'alt' | 'src' } = {}): Promise<string[]> {
    return this.page.evaluate(({ selector: sel, ignoreAlt, visibleOnly, label }) => {
      const bad = (i: HTMLImageElement): boolean => {
        const ok = i.complete && i.naturalWidth > 0;
        const distorted = ok && Math.abs(i.naturalWidth / i.naturalHeight - i.width / i.height) / (i.naturalWidth / i.naturalHeight) > 0.15 && getComputedStyle(i).objectFit === 'fill';
        return !ok || distorted;
      };
      return Array.from(document.querySelectorAll<HTMLImageElement>(sel))
        .filter((i) => (!ignoreAlt || i.alt !== ignoreAlt) && (!visibleOnly || i.getBoundingClientRect().width > 0) && bad(i))
        .map((i) => (label === 'alt' ? (i.alt || i.src).slice(0, 60) : (i.currentSrc || i.src).slice(0, 80)));
    }, { selector, ignoreAlt: opts.ignoreAlt ?? '', visibleOnly: opts.visibleOnly ?? false, label: opts.label ?? 'src' });
  }

  private get brandTabs(): Locator {
    return this.page.locator(`${CINEMA_ROOT} > .MuiTabs-root [role="tab"]`);
  }

  async cinemaBrandNames(): Promise<string[]> {
    await this.ensureScheduleLoaded();
    return this.brandTabs.evaluateAll((tabs) => tabs.map((t) => t.querySelector('img')?.getAttribute('alt') ?? ''));
  }

  async clickCinemaBrand(index: number): Promise<void> {
    await this.ensureScheduleLoaded();
    const tab = this.brandTabs.nth(index);
    await tab.scrollIntoViewIfNeeded();
    await tab.evaluate((el) => (el as HTMLElement).click());
  }

  async clickCinemaBrandByName(name: string): Promise<void> {
    const names = await this.cinemaBrandNames();
    const key = name.toLowerCase().replace(/ /g, '-').split('-')[0];
    const index = names.findIndex((n) => n.toLowerCase().includes(key));
    if (index < 0) throw new Error(`Cinema brand '${name}' not in ${JSON.stringify(names)}`);
    await this.clickCinemaBrand(index);
  }

  async cinemaBranches(): Promise<string[][]> {
    await this.ensureScheduleLoaded();
    return this.page.evaluate(() => {
      const root = document.querySelector('#cumRap + div');
      const panel = Array.from(root?.querySelectorAll<HTMLElement>("[role='tabpanel']") ?? []).find((p) => !p.hidden && p.querySelector('h4'));
      if (!panel) return [];
      return Array.from(panel.querySelectorAll("[role='tab']")).map((t) => [(t.querySelector('h4') as HTMLElement | null)?.innerText ?? '', (t.querySelector('h6') as HTMLElement | null)?.innerText ?? '']);
    });
  }

  async showtimeMovies(): Promise<[string, string, number][]> {
    await this.ensureScheduleLoaded();
    return this.page.evaluate(() => {
      const root = document.querySelector('#cumRap + div');
      const panels = Array.from(root?.querySelectorAll<HTMLElement>("[role='tabpanel']") ?? []).filter((p) => !p.hidden && p.querySelector("a[href^='/purchase/']"));
      const rows: [string, string, number][] = [];
      panels.forEach((p) => p.querySelectorAll('h2').forEach((h) => {
        const badge = h.querySelector('span') as HTMLElement | null;
        const title = Array.from(h.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
        const item = h.closest('div')?.parentElement;
        rows.push([title, badge ? badge.innerText.trim() : '', item ? item.querySelectorAll("a[href^='/purchase/']").length : 0]);
      }));
      return rows;
    });
  }

  async showtimes(): Promise<string[][]> {
    await this.ensureScheduleLoaded();
    return this.page.evaluate(() => {
      const root = document.querySelector('#cumRap + div');
      return Array.from(root?.querySelectorAll<HTMLAnchorElement>("a[href^='/purchase/']") ?? [])
        .filter((a) => a.getBoundingClientRect().width > 0)
        .map((a) => [a.innerText.replace(/\s+/g, ' ').trim(), a.getAttribute('href') ?? '']);
    });
  }

  async clickFirstShowtime(): Promise<void> {
    await this.ensureScheduleLoaded();
    const link = this.page.locator(`${CINEMA_ROOT} a[href^="/purchase/"]`).locator('visible=true').first();
    await link.scrollIntoViewIfNeeded();
    await link.evaluate((el) => (el as HTMLElement).click());
  }

  async showtimesPerMovie(): Promise<string[][]> {
    await this.ensureScheduleLoaded();
    return this.page.evaluate(() => {
      const root = document.querySelector('#cumRap + div');
      const panels = Array.from(root?.querySelectorAll<HTMLElement>("[role='tabpanel']") ?? []).filter((p) => !p.hidden && p.querySelector("a[href^='/purchase/']"));
      const rows: string[][] = [];
      panels.forEach((p) => p.querySelectorAll('h2').forEach((h) => {
        const title = Array.from(h.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
        const times = Array.from(h.parentElement?.querySelectorAll<HTMLAnchorElement>("a[href^='/purchase/']") ?? []).map((a) => a.innerText.replace(/\s+/g, ' ').trim());
        rows.push([title, ...times]);
      }));
      return rows;
    });
  }

  async showtimePosterProblems(): Promise<string[]> {
    await this.ensureScheduleLoaded();
    return this.imageProblems(`${CINEMA_ROOT} [role="tabpanel"] img`, { visibleOnly: true });
  }

  async scrollShowtimeArea(): Promise<number[]> {
    await this.ensureScheduleLoaded();
    return this.page.evaluate(() => {
      const root = document.querySelector('#cumRap + div');
      const area = Array.from(root?.querySelectorAll<HTMLElement>('*') ?? []).find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 5);
      const before = Math.round(window.scrollY);
      if (!area) return [0, before, before, 0];
      area.scrollTop = area.scrollHeight;
      return [Math.round(area.scrollTop), before, Math.round(window.scrollY), 1];
    });
  }

  async isTabDisplayed(tab: string): Promise<boolean> {
    await this.ensureLoaded();
    return this.isTextDisplayed(tab, '#tinTuc');
  }

  async clickTab(tab: string): Promise<void> {
    await this.ensureLoaded();
    await this.clickByText(tab, '#tinTuc');
  }

  async openTab(tab: string): Promise<void> {
    await this.clickTab(tab);
    const [images, chars] = await this.readNewsPanel();
    if (images > 0 || chars > 20) return;
    const more = this.page.locator('#tinTuc').getByRole('button', { name: 'XEM THÊM' }).first();
    if (await more.isVisible()) {
      await more.scrollIntoViewIfNeeded();
      await more.click();
    }
  }

  async isTabActive(tab: string): Promise<boolean> {
    const el = this.textElement(tab, '#tinTuc');
    try {
      await expect(el).toBeVisible({ timeout: 3_000 });
    } catch {
      return false;
    }
    return el.evaluate((node) => {
      let e: HTMLElement | null = node as HTMLElement;
      for (let i = 0; i < 4 && e && e !== document.body; i++, e = e.parentElement) if (e.getAttribute('aria-selected') === 'true') return true;
      return false;
    });
  }

  async newsPanelSize(): Promise<[number, number]> {
    let size: [number, number] = [0, 0];
    try {
      await expect.poll(async () => { size = await this.readNewsPanel(); return size[0] + size[1]; }, { timeout: 10_000 }).toBeGreaterThan(0);
    } catch {
    }
    return size;
  }

  private async readNewsPanel(): Promise<[number, number]> {
    return this.page.evaluate(() => {
      const panel = Array.from(document.querySelectorAll<HTMLElement>("#tinTuc [role='tabpanel']")).find((p) => !p.hidden);
      if (!panel) return [0, 0] as [number, number];
      return [panel.querySelectorAll('img').length, (panel.innerText || '').trim().length] as [number, number];
    });
  }

  async clickFirstNewsItem(): Promise<void> {
    const item = this.page.locator("#tinTuc [role='tabpanel']:not([hidden])").first().locator('a[href], img').first();
    await expect(item, 'Tab tin tức phải có mục để click').toBeVisible();
    await item.scrollIntoViewIfNeeded();
    await item.evaluate((el) => (el as HTMLElement).click());
  }

  async newsImageProblems(): Promise<string[]> {
    return this.page.evaluate(() => {
      const panel = Array.from(document.querySelectorAll<HTMLElement>("#tinTuc [role='tabpanel']")).find((p) => !p.hidden);
      if (!panel) return [];
      return Array.from(panel.querySelectorAll('img')).filter((i) => {
        const ok = i.complete && i.naturalWidth > 0;
        const distorted = ok && Math.abs(i.naturalWidth / i.naturalHeight - i.width / i.height) / (i.naturalWidth / i.naturalHeight) > 0.15 && getComputedStyle(i).objectFit === 'fill';
        return !ok || distorted;
      }).map((i) => (i.currentSrc || i.src) + (i.complete && i.naturalWidth > 0 ? ' (distorted)' : ' (broken)'));
    });
  }

  async appSectionText(): Promise<string> {
    await this.ensureLoaded();
    return this.page.evaluate(() => (document.querySelector('#ungDung') as HTMLElement | null)?.innerText ?? '');
  }

  async appImageProblems(): Promise<string[]> {
    await this.ensureLoaded();
    if ((await this.page.locator('#ungDung').count()) === 0) return ['#ungDung not found'];
    return this.imageProblems('#ungDung img', { label: 'alt' });
  }

  async appStoreLinks(): Promise<string[]> {
    await this.ensureLoaded();
    return this.page.evaluate(() => Array.from(document.querySelectorAll<HTMLAnchorElement>('#ungDung a[href]')).map((a) => a.href));
  }

  async isFooterDisplayed(): Promise<boolean> {
    await this.ensureLoaded();
    await this.scrollToBottom();
    return this.footer.isVisible();
  }

  async footerText(): Promise<string> {
    await this.ensureLoaded();
    await this.scrollToBottom();
    return this.footer.innerText();
  }

  async footerLinks(): Promise<string[]> {
    await this.ensureLoaded();
    await this.scrollToBottom();
    return this.page.evaluate(() => Array.from(document.querySelectorAll<HTMLAnchorElement>('footer a[href]')).map((a) => a.href));
  }

  async clickFooterText(text: string): Promise<void> {
    await this.scrollToBottom();
    await this.clickByText(text, 'footer');
  }

  async footerImageProblems(linkSelector: string): Promise<string[]> {
    await this.ensureLoaded();
    await this.scrollToBottom();
    return this.imageProblems(`${linkSelector} img`, { label: 'alt' });
  }

  async partnerLinks(): Promise<string[]> {
    await this.ensureLoaded();
    await this.scrollToBottom();
    return this.page.evaluate(() => Array.from(document.querySelectorAll<HTMLImageElement>("footer a[href^='http'] img[alt$='logo']")).map((i) => (i.closest('a') as HTMLAnchorElement).href));
  }

  async clickPartnerLogo(index: number): Promise<void> {
    await this.ensureLoaded();
    await this.scrollToBottom();
    const link = this.page.locator("footer a[href^='http']").filter({ has: this.page.locator("img[alt$='logo']") }).nth(index);
    await link.scrollIntoViewIfNeeded();
    await link.evaluate((el) => (el as HTMLElement).click());
  }

  async isSectionInViewport(selector: string): Promise<boolean> {
    return this.page.evaluate((sel) => {
      const e = document.querySelector(sel);
      if (!e) return false;
      const r = e.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    }, selector);
  }

  async firstMovieDetailLink(): Promise<string | null> {
    await this.ensureLoaded();
    return this.page.evaluate(() => (document.querySelector("#lichChieu a[href^='/detail/']") as HTMLAnchorElement | null)?.href ?? null);
  }
}
