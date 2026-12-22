import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './base.page';

export class LoginPage extends BasePage {
  readonly account: Locator;
  readonly password: Locator;
  readonly submitButton: Locator;
  readonly rememberCheckbox: Locator;
  readonly rememberLabel: Locator;
  readonly title: Locator;
  readonly registerLink: Locator;
  readonly confirmPassword: Locator;

  constructor(page: Page) {
    super(page);
    this.account = page.locator('#taiKhoan');
    this.password = page.locator('#matKhau');
    this.submitButton = page.getByRole('button', { name: /^đăng nhập$/i });
    this.rememberCheckbox = page.locator('input[type="checkbox"]');
    this.rememberLabel = page.getByText('Nhớ tài khoản', { exact: true });
    this.title = page.locator('h1, h2, h3, h4, h5, h6, p').filter({ hasText: /^Đăng nhập$/ }).first();
    this.registerLink = page.getByRole('link', { name: /chưa có tài khoản/i });
    this.confirmPassword = page.locator('#confirmPassWord');
  }

  async submit(): Promise<void> {
    await this.notify.clearRecorded();
    await this.submitButton.click();
  }

  async submitByEnter(): Promise<void> {
    await this.notify.clearRecorded();
    await this.password.press('Enter');
  }

  async submitRepeatedly(times: number): Promise<void> {
    await this.notify.clearRecorded();
    await this.submitButton.evaluate((el, n) => { for (let i = 0; i < n; i++) (el as HTMLElement).click(); }, times);
  }

  async login(account: string, password: string): Promise<void> {
    await this.typeInto(this.account, account);
    await this.typeInto(this.password, password);
    await this.submit();
  }

  async tickRemember(): Promise<void> {
    if (!(await this.rememberCheckbox.isChecked())) await this.rememberLabel.click();
  }

  async togglePasswordEye(): Promise<void> {
    await this.eyeOf(this.password).click();
  }

  async goToRegister(): Promise<void> {
    await this.registerLink.click();
  }

  async isFormVisible(): Promise<boolean> {
    return (await this.submitButton.isVisible()) && (await this.confirmPassword.count()) === 0;
  }

  async expectFormVisible(): Promise<void> {
    await expect(this.submitButton).toBeVisible();
    await expect(this.confirmPassword).toHaveCount(0);
  }

  async passwordType(): Promise<string | null> {
    return this.password.getAttribute('type');
  }

  async isPasswordEyeVisible(): Promise<boolean> {
    return this.eyeOf(this.password).isVisible();
  }

  tabOrderControls(): Record<string, Locator> {
    return {
      account: this.account,
      password: this.password,
      remember: this.rememberCheckbox,
      submit: this.submitButton,
      registerLink: this.registerLink,
    };
  }
}
