import { test as base, expect, Page } from '@playwright/test';
import { AuthActions } from '../actions/auth.actions';
import { installNotificationRecorder, NotificationComponent } from '../components/notification.component';
import { AccountPage } from '../pages/account.page';
import { DetailPage } from '../pages/detail.page';
import { HomePage } from '../pages/home.page';
import { LoginPage } from '../pages/login.page';
import { PurchasePage } from '../pages/purchase.page';
import { RegisterPage } from '../pages/register.page';
import { logger } from '../utils/logger';

interface Fixtures {
  home: HomePage;
  registerPage: RegisterPage;
  loginPage: LoginPage;
  notify: NotificationComponent;
  detail: DetailPage;
  accountPage: AccountPage;
  purchase: PurchasePage;
  auth: AuthActions;
  lifecycle: void;
}

export const test = base.extend<Fixtures>({
  page: async ({ page }, use) => {
    await installNotificationRecorder(page);
    await use(page);
  },
  home: async ({ page }, use) => use(new HomePage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  notify: async ({ page }, use) => use(new NotificationComponent(page)),
  detail: async ({ page }, use) => use(new DetailPage(page)),
  accountPage: async ({ page }, use) => use(new AccountPage(page)),
  purchase: async ({ page }, use) => use(new PurchasePage(page)),
  auth: async ({ home, loginPage, registerPage }, use) => use(new AuthActions(home, loginPage, registerPage)),

  lifecycle: [
    async ({ home }, use, testInfo) => {
      logger.info(`▶ START  ${testInfo.title}`);
      await home.open();
      await use();
      logger.info(`■ END    ${testInfo.title} → ${testInfo.status}${testInfo.error ? ` | ${testInfo.error.message?.split('\n')[0]}` : ''}`);
    },
    { auto: true },
  ],
});

export { expect };

export async function step<T>(title: string, body: () => Promise<T>): Promise<T> {
  logger.info(`  STEP: ${title}`);
  return test.step(title, body);
}

export async function evidence(page: Page, title: string): Promise<void> {
  logger.info(`  EVIDENCE: ${title}`);
  await test.info().attach(title, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
}
