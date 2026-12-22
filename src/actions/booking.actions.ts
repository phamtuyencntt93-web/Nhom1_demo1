import { expect, Page } from '@playwright/test';
import { UserData } from '../models/user';
import { PurchasePage } from '../pages/purchase.page';
import { newUser } from '../utils/test-data';
import { AuthActions } from './auth.actions';

export const BOOK_SUCCESS = 'Đặt vé thành công';

export async function bookTicket(purchase: PurchasePage, seats = 1): Promise<void> {
  await purchase.openBest();
  for (let i = 0; i < seats; i++) {
    const seat = await purchase.findFreeSeat(0);
    expect(seat, `Pre-condition: cần ít nhất ${seats} ghế còn trống`).toBeGreaterThanOrEqual(0);
    await purchase.clickSeat(seat);
  }
  await purchase.clickBook();
  expect(await purchase.notify.waitForText(BOOK_SUCCESS, 15_000), 'Pre-condition: đặt vé phải thành công').toBe(true);
  await purchase.notify.closeIfPresent();
}

export async function registerLoginAndBook(auth: AuthActions, page: Page, tickets: number): Promise<UserData> {
  const user = await auth.registerUser(newUser());
  await auth.loginSuccessfully(user.account, user.password);
  const purchase = new PurchasePage(page);
  for (let i = 0; i < tickets; i++) await bookTicket(purchase, 1);
  return user;
}

export async function registerAndLogin(auth: AuthActions): Promise<UserData> {
  const user = await auth.registerUser(newUser());
  await auth.loginSuccessfully(user.account, user.password);
  return user;
}
