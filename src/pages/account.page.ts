import { expect, Locator, Page } from '@playwright/test';
import { logger } from '../utils/logger';
import { BasePage } from './base.page';

export class AccountPage extends BasePage {
  readonly account: Locator;
  readonly password: Locator;
  readonly fullName: Locator;
  readonly email: Locator;
  readonly phone: Locator;
  readonly userType: Locator;
  readonly updateButton: Locator;
  readonly eyeIcon: Locator;

  constructor(page: Page) {
    super(page);
    this.account = page.locator('#taiKhoan');
    this.password = page.locator('#matKhau');
    this.fullName = page.locator('#hoTen');
    this.email = page.locator('#email');
    this.phone = page.locator('#soDt');
    this.userType = page.locator('#outlined-age-native-simple');
    this.updateButton = page.locator('form button.MuiButton-contained').first();
    this.eyeIcon = this.formControl(this.password).locator('button').first();
  }

  async open(waitTickets = true): Promise<void> {
    await this.page.goto('/account', { waitUntil: 'domcontentloaded' });
    await this.ensureLoaded(waitTickets);
  }

  async ensureLoaded(waitTickets = true): Promise<void> {
    try {
      await expect(this.page.getByText('Lịch sử đặt vé').first()).toBeVisible({ timeout: 30_000 });
      if (!waitTickets) return;
      let last = -1;
      await expect.poll(async () => {
        const count = await this.ticketCount();
        const stable = count > 0 && count === last;
        last = count;
        return stable;
      }, { timeout: 15_000 }).toBe(true);
    } catch {
      logger.warn('Booking history did not finish loading (may be empty)');
    }
  }

  async ensureFormLoaded(): Promise<void> {
    try {
      await expect(this.account).not.toHaveValue('', { timeout: 30_000 });
    } catch {
      logger.warn('The settings form did not load its data');
    }
  }

  async isHistoryTitleDisplayed(): Promise<boolean> {
    return this.page.getByText('Lịch sử đặt vé').first().isVisible();
  }

  async ticketCount(): Promise<number> {
    return this.page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('main h3')).filter((h) => /^Ngày đặt:/.test(h.innerText.trim())).length);
  }

  async tickets(): Promise<string[][]> {
    return this.page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('main h3'))
        .filter((h) => /^Ngày đặt:/.test(h.innerText.trim()))
        .map((h) => Array.from(h.closest('.MuiGrid-container')?.children ?? []).map((c) => (c as HTMLElement).innerText.replace(/\s+/g, ' ').trim())),
    );
  }

  async rowColor(ticketIndex: number, rowIndex: number): Promise<string> {
    return this.page.evaluate(([t, r]) => {
      const heads = Array.from(document.querySelectorAll<HTMLElement>('main h3')).filter((h) => /^Ngày đặt:/.test(h.innerText.trim()));
      const box = heads[t].closest('.MuiGrid-container') as HTMLElement;
      const cell = box.children[r] as HTMLElement;
      return getComputedStyle((cell.querySelector('*') as HTMLElement | null) ?? cell).color;
    }, [ticketIndex, rowIndex]);
  }

  async isFormDisplayed(): Promise<boolean> {
    return this.account.isVisible();
  }

  async userTypeText(): Promise<string> {
    return this.userType.evaluate((el) => {
      const s = el as HTMLSelectElement;
      return (s.options[s.selectedIndex]?.text ?? '').trim();
    });
  }

  async userTypeOptions(): Promise<string[]> {
    return (await this.userType.locator('option').allInnerTexts()).map((t) => t.trim());
  }

  async isAccountReadOnly(): Promise<boolean> {
    return this.account.evaluate((el) => (el as HTMLInputElement).readOnly || (el as HTMLInputElement).disabled);
  }

  async tryTypeInAccount(text: string): Promise<string> {
    try {
      await this.account.pressSequentially(text, { timeout: 2_000 });
    } catch {
    }
    return this.account.inputValue();
  }

  async setField(field: Locator, value: string): Promise<void> {
    await field.fill(value);
  }

  setPassword(v: string): Promise<void> { return this.setField(this.password, v); }
  setFullName(v: string): Promise<void> { return this.setField(this.fullName, v); }
  setEmail(v: string): Promise<void> { return this.setField(this.email, v); }
  setPhone(v: string): Promise<void> { return this.setField(this.phone, v); }

  async fillProfile(fullName: string, email: string, phone: string): Promise<void> {
    await this.setFullName(fullName);
    await this.setEmail(email);
    await this.setPhone(phone);
  }

  async readProfile(): Promise<{ account: string; fullName: string; email: string; phone: string }> {
    return {
      account: await this.account.inputValue(),
      fullName: await this.fullName.inputValue(),
      email: await this.email.inputValue(),
      phone: await this.phone.inputValue(),
    };
  }

  async clickPasswordEye(): Promise<void> {
    await this.eyeIcon.click();
  }

  async clickUpdate(): Promise<void> {
    await this.notify.clearRecorded();
    await this.updateButton.click();
  }

  async clickUpdateRepeatedly(times: number): Promise<void> {
    await this.notify.clearRecorded();
    await this.updateButton.evaluate((el, n) => { for (let i = 0; i < n; i++) (el as HTMLElement).click(); }, times);
  }

  async forceUserType(text: string): Promise<void> {
    await this.userType.evaluate((el, t) => {
      const s = el as HTMLSelectElement;
      s.disabled = false; s.removeAttribute('disabled'); s.removeAttribute('readonly');
      const o = Array.from(s.options).find((x) => x.text.trim() === t);
      if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); }
    }, text);
  }

  async fieldValidationTexts(): Promise<string[]> {
    const texts = await this.page.locator('form .MuiFormHelperText-root').allInnerTexts();
    return texts.map((t) => t.trim()).filter(Boolean);
  }

  async formText(): Promise<string> {
    return this.page.evaluate(() => (document.querySelector('form') as HTMLElement | null)?.innerText ?? '');
  }

  labelOf(field: 'account' | 'password' | 'fullName' | 'email' | 'phone'): Locator {
    return this.fieldLabel({ account: this.account, password: this.password, fullName: this.fullName, email: this.email, phone: this.phone }[field]);
  }

  formTabOrderControls(): Record<string, Locator> {
    return { account: this.account, password: this.password, fullName: this.fullName, email: this.email, phone: this.phone, userType: this.userType, update: this.updateButton };
  }
}
