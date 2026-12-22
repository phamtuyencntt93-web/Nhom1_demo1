import { expect, Locator, Page } from '@playwright/test';
import { UserData } from '../models/user';
import { BasePage } from './base.page';

export class RegisterPage extends BasePage {
  readonly account: Locator;
  readonly password: Locator;
  readonly confirmPassword: Locator;
  readonly fullName: Locator;
  readonly email: Locator;
  readonly submitButton: Locator;
  readonly loginLink: Locator;
  readonly closeIcon: Locator;

  constructor(page: Page) {
    super(page);
    this.account = page.locator('#taiKhoan');
    this.password = page.locator('input[name="matKhau"]');
    this.confirmPassword = page.locator('#confirmPassWord');
    this.fullName = page.locator('#hoTen');
    this.email = page.locator('#email');
    this.submitButton = page.getByRole('button', { name: /^đăng ký$/i });
    this.loginLink = page.getByRole('link', { name: /đã có tài khoản/i });
    this.closeIcon = page.locator('.ant-modal-close, .swal2-close, button.close, [aria-label="Close"]').first();
  }

  async fillForm(user: UserData): Promise<void> {
    await this.typeInto(this.account, user.account);
    await this.typeInto(this.password, user.password);
    await this.typeInto(this.confirmPassword, user.confirmPassword);
    await this.typeInto(this.fullName, user.fullName);
    await this.typeInto(this.email, user.email);
  }

  async submit(): Promise<void> {
    await this.notify.clearRecorded();
    await this.submitButton.click();
  }

  async register(user: UserData): Promise<void> {
    await this.fillForm(user);
    await this.submit();
  }

  async submitRepeatedly(times: number): Promise<void> {
    await this.notify.clearRecorded();
    await this.submitButton.evaluate((el, n) => { for (let i = 0; i < n; i++) (el as HTMLElement).click(); }, times);
  }

  async submitByEnter(): Promise<void> {
    await this.notify.clearRecorded();
    await this.email.press('Enter');
  }

  async togglePasswordEye(): Promise<void> {
    await this.eyeOf(this.password).click();
  }

  async toggleConfirmPasswordEye(): Promise<void> {
    await this.eyeOf(this.confirmPassword).click();
  }

  async goToLogin(): Promise<void> {
    await this.loginLink.click();
  }

  async isFormVisible(): Promise<boolean> {
    return this.confirmPassword.isVisible();
  }

  async expectFormVisible(): Promise<void> {
    await expect(this.confirmPassword).toBeVisible();
  }

  async expectFormClosed(): Promise<void> {
    await expect(this.confirmPassword).toBeHidden();
  }

  async typeOf(field: Locator): Promise<string | null> {
    return field.getAttribute('type');
  }

  async values(): Promise<UserData> {
    return {
      account: await this.account.inputValue(),
      password: await this.password.inputValue(),
      confirmPassword: await this.confirmPassword.inputValue(),
      fullName: await this.fullName.inputValue(),
      email: await this.email.inputValue(),
    };
  }

  get requiredFields(): Record<string, Locator> {
    return { account: this.account, password: this.password, confirmPassword: this.confirmPassword, fullName: this.fullName, email: this.email };
  }

  tabOrderControls(): Record<string, Locator> {
    return { ...this.requiredFields, submit: this.submitButton };
  }
}
