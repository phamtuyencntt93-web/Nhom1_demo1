import { expect } from '@playwright/test';
import { UserData } from '../models/user';
import { HomePage } from '../pages/home.page';
import { LoginPage } from '../pages/login.page';
import { Outcome } from '../pages/base.page';
import { RegisterPage } from '../pages/register.page';
import { includesText } from '../utils/text';
import { msg, newUser, validUser } from '../utils/test-data';

export class AuthActions {
  constructor(
    private readonly home: HomePage,
    private readonly loginPage: LoginPage,
    private readonly registerPage: RegisterPage,
  ) {}

  private get notify() {
    return this.home.notify;
  }

  async openRegister(): Promise<void> {
    if (!(await this.registerPage.isFormVisible())) {
      await this.notify.closeIfPresent();
      if (!(await this.home.nav.registerLink.isVisible())) await this.home.open();
      await this.home.nav.goToRegister();
    }
    await this.registerPage.expectFormVisible();
  }

  async openLogin(): Promise<void> {
    if (!(await this.loginPage.isFormVisible())) {
      await this.notify.closeIfPresent();
      if (!(await this.home.nav.loginLink.isVisible())) await this.home.open();
      await this.home.nav.goToLogin();
    }
    await this.loginPage.expectFormVisible();
  }

  async registerUser(user: UserData = newUser()): Promise<UserData> {
    await this.openRegister();
    await this.registerPage.register(user);
    expect(await this.notify.waitForText(msg.registerSuccess), `Pre-condition failed: cannot register ${user.account}`).toBe(true);
    await this.notify.closeIfPresent();
    return user;
  }

  async login(account: string, password: string): Promise<Outcome> {
    await this.openLogin();
    await this.loginPage.login(account, password);
    return this.loginPage.waitForOutcome();
  }

  async loginSuccessfully(account: string, password: string): Promise<void> {
    await this.openLogin();
    await this.loginPage.login(account, password);
    expect(await this.notify.waitForText(msg.loginSuccess), `Pre-condition failed: cannot login with ${account}`).toBe(true);
    await this.notify.closeIfPresent();
    await this.home.nav.expectLoggedIn();
  }

  async loginAsValidUser(): Promise<{ account: string; password: string }> {
    const user = validUser();
    await this.loginSuccessfully(user.account, user.password);
    return user;
  }

  async expectLoginFails(account: string, password: string): Promise<void> {
    await this.home.open();
    const outcome = await this.login(account, password);
    expect(includesText(outcome.notices, msg.loginSuccess), `Account "${account}" must not be able to login (account was created?)`).toBe(false);
  }

  async openLogoutDialog(): Promise<void> {
    await this.home.nav.clickLogout();
    await this.notify.expectText(msg.logoutConfirm);
  }

  async logout(): Promise<void> {
    await this.openLogoutDialog();
    await this.notify.clearRecorded();
    await this.notify.confirm();
    await this.home.nav.expectLoggedOut();
    await this.notify.closeIfPresent();
  }
}
