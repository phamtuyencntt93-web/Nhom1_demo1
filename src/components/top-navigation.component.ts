import { expect, Locator, Page } from '@playwright/test';
import { env } from '../../config/env';

export class TopNavigationComponent {
  readonly header: Locator;
  readonly registerLink: Locator;
  readonly loginLink: Locator;
  readonly logoutButton: Locator;
  readonly menuIcon: Locator;

  constructor(private readonly page: Page) {
    this.header = page.locator('header').first();
    this.registerLink = this.header.locator('a[href="/sign-up"]');
    this.loginLink = this.header.locator('a[href="/sign-in"]');
    this.logoutButton = page.getByText(/^\s*đăng xuất\s*$/i).filter({ visible: true }).first();
    this.menuIcon = this.header.locator('.MuiSvgIcon-root').first();
  }

  async revealMenu(target: Locator): Promise<void> {
    if ((await target.isVisible()) || !(await this.menuIcon.isVisible())) return;
    await this.menuIcon.click();
    await expect(target).toBeVisible();
  }

  async goToRegister(): Promise<void> {
    await this.revealMenu(this.registerLink);
    await this.registerLink.click();
  }

  async goToLogin(): Promise<void> {
    await this.revealMenu(this.loginLink);
    await this.loginLink.click();
  }

  async clickLogout(): Promise<void> {
    await this.revealMenu(this.logoutButton);
    await this.logoutButton.click();
  }

  async isLoggedIn(): Promise<boolean> {
    return this.logoutButton.isVisible();
  }

  async expectLoggedIn(): Promise<void> {
    await expect(this.logoutButton).toBeVisible({ timeout: env.timeouts.notification });
  }

  async expectLoggedOut(): Promise<void> {
    await expect(this.loginLink).toBeVisible({ timeout: env.timeouts.notification });
    await expect(this.registerLink).toBeVisible();
    await expect(this.logoutButton).toBeHidden();
  }

  async expectHeaderContains(text: string): Promise<void> {
    await expect(this.header).toContainText(text);
  }

  async userName(): Promise<string> {
    const lines = (await this.header.innerText()).split('\n').map((l) => l.trim()).filter(Boolean);
    const index = lines.findIndex((l) => /^đăng xuất$/i.test(l));
    return index > 0 ? lines[index - 1] : '';
  }
}
