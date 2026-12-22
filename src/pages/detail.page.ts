import { expect, Locator, Page } from '@playwright/test';
import { TopNavigationComponent } from '../components/top-navigation.component';
import { logger } from '../utils/logger';
import { BasePage } from './base.page';

const CINEMA_LIST = '#cinemaList';
const ACTIVE_PANEL = `${CINEMA_LIST} [role='tabpanel']`;

export class DetailPage extends BasePage {
  readonly nav: TopNavigationComponent;
  readonly header: Locator;
  readonly logo: Locator;
  readonly titleHeading: Locator;
  readonly brandTabs: Locator;
  readonly playButton: Locator;
  readonly trailer: Locator;

  constructor(page: Page) {
    super(page);
    this.nav = new TopNavigationComponent(page);
    this.header = page.locator('header').first();
    this.logo = page.locator('header img').first();
    this.titleHeading = page.locator('h1').first();
    this.brandTabs = page.locator(`${CINEMA_LIST} [role='tab']`);
    this.playButton = page.locator("img[alt='video-button']").first();
    this.trailer = page.locator('.modal-video');
  }

  async open(urlOrPath: string): Promise<void> {
    await this.page.goto(urlOrPath, { waitUntil: 'domcontentloaded' });
    await this.ensureLoaded();
  }

  async openRaw(urlOrPath: string): Promise<void> {
    await this.page.goto(urlOrPath, { waitUntil: 'domcontentloaded' });
    try {
      await expect.poll(async () => (await this.title()).length > 0 || (await this.header.isVisible()), { timeout: 3_000 }).toBe(true);
    } catch {
    }
  }

  async ensureLoaded(timeout = 30_000): Promise<void> {
    try {
      await expect.poll(async () => (await this.title()).length > 0, { timeout }).toBe(true);
    } catch {
      logger.warn(`Movie detail did not load within ${timeout / 1000}s`);
      return;
    }
    try {
      await expect.poll(async () => (await this.brandTabs.count()) > 0, { timeout: 5_000 }).toBe(true);
    } catch {
    }
  }

  async isLoaded(): Promise<boolean> {
    return (await this.title()).length > 0;
  }

  private async textOf(tag: string): Promise<string> {
    return this.page.evaluate((t) => {
      const h = Array.from(document.querySelectorAll<HTMLElement>(t)).find((e) => !e.closest('header'));
      return h ? h.innerText.trim() : '';
    }, tag);
  }

  async title(): Promise<string> {
    return this.page.evaluate(() => (document.querySelector('h1') as HTMLElement | null)?.innerText.trim() ?? '');
  }

  releaseDate(): Promise<string> {
    return this.textOf('h4');
  }

  duration(): Promise<string> {
    return this.textOf('h5');
  }

  async scoreText(): Promise<string> {
    return this.page.evaluate(() => {
      const c = Array.from(document.querySelectorAll<HTMLElement>('.MuiTypography-caption')).find((e) => !e.closest('header'));
      return c ? c.innerText.trim() : '';
    });
  }

  filledStars(): Promise<number> {
    return this.page.locator('.MuiRating-iconFilled').count();
  }

  starCount(): Promise<number> {
    return this.page.locator('.MuiRating-icon').count();
  }

  async posterInfo(): Promise<{ url: string; ok: boolean; w: number; h: number }> {
    return this.page.evaluate(
      () =>
        new Promise<{ url: string; ok: boolean; w: number; h: number }>((resolve) => {
          let e: HTMLElement | null = document.querySelector("img[alt='video-button']");
          let url = '';
          while (e && e !== document.body) {
            const bg = getComputedStyle(e).backgroundImage;
            if (bg && bg !== 'none') {
              const m = /url\("?([^")]+)"?\)/.exec(bg);
              if (m) { url = m[1]; break; }
            }
            e = e.parentElement;
          }
          if (!url) return resolve({ url: '', ok: false, w: 0, h: 0 });
          const img = new Image();
          img.onload = () => resolve({ url, ok: true, w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => resolve({ url, ok: false, w: 0, h: 0 });
          img.src = url;
        }),
    );
  }

  async isBuyButtonDisplayed(): Promise<boolean> {
    return this.isTextDisplayed('Mua vé');
  }

  async clickBuy(): Promise<void> {
    await this.notify.clearRecorded();
    await this.clickByText('Mua vé');
  }

  async clickPlay(): Promise<void> {
    await this.playButton.evaluate((el) => (el as HTMLElement).click());
  }

  async isTrailerOpen(): Promise<boolean> {
    return this.trailer.first().isVisible();
  }

  async isTrailerClosed(): Promise<boolean> {
    try {
      await expect(this.trailer).toHaveCount(0, { timeout: 10_000 });
      return true;
    } catch {
      return !(await this.trailer.first().isVisible());
    }
  }

  async trailerSource(): Promise<string> {
    return this.page.evaluate(() => (document.querySelector('.modal-video iframe') as HTMLIFrameElement | null)?.src ?? '');
  }

  async closeTrailer(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async brandNames(): Promise<string[]> {
    return this.brandTabs.evaluateAll((tabs) => tabs.map((t) => t.querySelector('img')?.getAttribute('alt') ?? ''));
  }

  async clickBrand(index: number): Promise<void> {
    const tab = this.brandTabs.nth(index);
    await expect(tab, `Tab cụm rạp #${index}`).toBeAttached();
    await tab.scrollIntoViewIfNeeded();
    await tab.evaluate((el) => (el as HTMLElement).click());
  }

  async brandLogoProblems(): Promise<string[]> {
    return this.page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLImageElement>("#cinemaList [role='tab'] img")).filter((i) => {
        const ok = i.complete && i.naturalWidth > 0;
        const distorted = ok && Math.abs(i.naturalWidth / i.naturalHeight - i.width / i.height) / (i.naturalWidth / i.naturalHeight) > 0.15 && getComputedStyle(i).objectFit === 'fill';
        return !ok || distorted;
      }).map((i) => i.alt || i.src.slice(0, 50)),
    );
  }

  async showtimeGroups(): Promise<string[][]> {
    return this.page.evaluate(() => {
      const panel = Array.from(document.querySelectorAll<HTMLElement>("#cinemaList [role='tabpanel']")).find((p) => !p.hidden);
      if (!panel) return [];
      const groups: string[][] = [];
      let current: string[] | null = null;
      panel.querySelectorAll<HTMLElement>("h3, a[href^='/purchase/']").forEach((e) => {
        if (e.tagName === 'H3') { current = [e.innerText.trim()]; groups.push(current); }
        else if (current) current.push(e.innerText.replace(/\s+/g, ' ').trim());
      });
      return groups;
    });
  }

  async showtimes(): Promise<string[][]> {
    return this.page.evaluate(() => {
      const panel = Array.from(document.querySelectorAll<HTMLElement>("#cinemaList [role='tabpanel']")).find((p) => !p.hidden);
      if (!panel) return [];
      return Array.from(panel.querySelectorAll<HTMLAnchorElement>("a[href^='/purchase/']")).map((a) => [a.innerText.replace(/\s+/g, ' ').trim(), a.getAttribute('href') ?? '']);
    });
  }

  async clickShowtime(index: number): Promise<void> {
    const link = this.page.locator(`${ACTIVE_PANEL}:not([hidden]) a[href^="/purchase/"]`).nth(index);
    await expect(link, `Suất chiếu #${index}`).toBeAttached();
    await link.scrollIntoViewIfNeeded();
    await link.evaluate((el) => (el as HTMLElement).click());
  }

  async hasTabs(...names: string[]): Promise<boolean> {
    for (const name of names) if (!(await this.isTextDisplayed(name))) return false;
    return true;
  }

  async isHeaderDisplayed(): Promise<boolean> {
    return this.header.isVisible();
  }

  async isLogoLoaded(): Promise<boolean> {
    return this.logo.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0);
  }

  async clickMenu(menu: string): Promise<void> {
    await this.clickByText(menu, 'header');
  }
}
