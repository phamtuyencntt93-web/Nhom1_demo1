import accountData from '../data/account.json';
import { env } from '../config/env';
import { expect, step, test } from '../src/fixtures/base.test';
import { Locator } from '@playwright/test';
import { registerAndLogin, registerLoginAndBook } from '../src/actions/booking.actions';
import { AccountPage } from '../src/pages/account.page';
import { PurchasePage } from '../src/pages/purchase.page';
import { DataGenerator } from '../src/utils/data-generator';
import { logger } from '../src/utils/logger';
import { trackDialogs } from '../src/utils/network';
import { msg, newUser, tc, validUser } from '../src/utils/test-data';
import { includesText } from '../src/utils/text';

const DEFAULT = accountData._default;
type Profile = { account: string; fullName: string; email: string; phone: string };

const USER_TYPE_DEFAULT = 'Khách Hàng';

async function restoreProfile(accountPage: AccountPage, original: Profile, recover?: () => Promise<void>): Promise<void> {
  try {
    await accountPage.open(false);
    await accountPage.ensureFormLoaded();
    if (!(await accountPage.isFormDisplayed()) && recover) {
      await recover();
      await accountPage.open(false);
      await accountPage.ensureFormLoaded();
    }
    if (!(await accountPage.isFormDisplayed())) {
      logger.warn('Cannot restore the account: the settings form is not displayed');
      return;
    }
    const shared = validUser();
    const name = original.fullName.length > 50 || /[<>\"\d]/.test(original.fullName) ? DEFAULT.fullName : original.fullName;
    const phone = /^0\d{9}$/.test(original.phone) ? original.phone : DEFAULT.phone;
    const email = /^[^\s@<>\"]+@[^\s@<>\"]+\.[^\s@<>\"]+$/.test(original.email) ? original.email : `${shared.account}@example.com`;
    await accountPage.password.fill(shared.password);
    await accountPage.fillProfile(name, email, phone);
    if ((await accountPage.userTypeText()) !== USER_TYPE_DEFAULT) await accountPage.forceUserType(USER_TYPE_DEFAULT);
    await accountPage.clickUpdate();
    await accountPage.notify.waitForText('thành công');
  } catch (error) {
    logger.warn(`Could not restore the account data: ${String(error)}`);
  }
}

const formTest = test.extend<{ original: Profile }>({
  original: [
    async ({ auth, accountPage }, use) => {
      const shared = validUser();
      const recover = async (): Promise<void> => { await auth.loginSuccessfully(shared.account, DEFAULT.newPassword); };
      await auth.loginAsValidUser();
      await accountPage.open(false);
      await accountPage.ensureFormLoaded();
      expect(await accountPage.isFormDisplayed(), "Form 'Cài đặt tài khoản chung' phải hiển thị cho tài khoản dùng chung").toBe(true);
      const original = await accountPage.readProfile();
      await use(original);
      await restoreProfile(accountPage, original, recover);
    },
    { auto: true },
  ],
});

function historyTestWith(tickets: number) {
  return test.extend({
    accountPage: async ({ auth, page }, use, testInfo) => {
      testInfo.setTimeout(testInfo.timeout + 90_000 * tickets);
      await registerLoginAndBook(auth, page, tickets);
      const accountPage = new AccountPage(page);
      await accountPage.open();
      await use(accountPage);
    },
  });
}
const historyTest = historyTestWith(1);
const historyTest2 = historyTestWith(2);

const updated = (accountPage: AccountPage, timeout = 10_000): Promise<boolean> => accountPage.notify.waitForText('thành công', timeout);

async function expectRejected(accountPage: AccountPage, field: Locator, what: string): Promise<void> {
  await accountPage.expectFieldError(field);
  expect(await accountPage.notify.waitForText('thành công', 2_000), `${what}: cập nhật không được thành công`).toBe(false);
}

test.describe('TaiKhoanCaiDatTaiKhoanChung', () => {
  test.describe.configure({ mode: 'default' });

  formTest(...tc('TC_ACCOUNT_001', '@smoke'), async ({ accountPage, home }) => {
    const user = validUser();
    expect.soft(await accountPage.account.inputValue(), 'Tài Khoản phải là tài khoản đang đăng nhập').toBe(user.account);
    expect.soft(await accountPage.password.inputValue(), 'Mật Khẩu có giá trị').not.toBe('');
    expect.soft(await accountPage.fullName.inputValue(), 'Họ Tên có giá trị').not.toBe('');
    expect.soft(await accountPage.email.inputValue(), 'Email có giá trị').not.toBe('');
    expect.soft(await accountPage.userTypeText(), 'Mã Loại Người Dùng có giá trị').not.toBe('');
    const header = (await home.nav.userName()).toLowerCase();
    expect.soft(header, `Tên trên Header phải khớp Họ Tên "${await accountPage.fullName.inputValue()}"`).toBe((await accountPage.fullName.inputValue()).toLowerCase());
  });

  formTest(...tc('TC_ACCOUNT_002', '@smoke'), async ({ accountPage }) => {
    const before = await accountPage.account.inputValue();
    const after = await accountPage.tryTypeInAccount('zzz');
    expect.soft(await accountPage.isAccountReadOnly(), 'Tài Khoản phải ở chế độ chỉ đọc').toBe(true);
    expect.soft(after, 'Tài Khoản không được thay đổi').toBe(before);
  });

  formTest(...tc('TC_ACCOUNT_003'), async ({ accountPage }) => {
    await expect(accountPage.password, 'Mật Khẩu phải bị che').toHaveAttribute('type', 'password');
  });

  formTest(...tc('TC_ACCOUNT_004'), async ({ accountPage }) => {
    await accountPage.clickPasswordEye();
    await expect(accountPage.password, 'Mật khẩu phải hiển thị rõ').toHaveAttribute('type', 'text');
    expect.soft(await accountPage.password.inputValue(), 'Mật khẩu hiển thị phải là giá trị thật').toBe(validUser().password);
    await accountPage.clickPasswordEye();
    await expect(accountPage.password, 'Mật khẩu phải bị che trở lại').toHaveAttribute('type', 'password');
  });

  formTest(...tc('TC_ACCOUNT_005'), async ({ accountPage }) => {
    await accountPage.password.fill('');
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.password, 'Mật khẩu trống');
  });

  formTest(...tc('TC_ACCOUNT_006'), async ({ accountPage }) => {
    await accountPage.fullName.fill('');
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.fullName, 'Họ tên trống');
  });

  formTest(...tc('TC_ACCOUNT_007'), async ({ accountPage }) => {
    await accountPage.email.fill('');
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.email, 'Email trống');
  });

  formTest(...tc('TC_ACCOUNT_008'), async ({ accountPage }) => {
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.setEmail(`user ${DataGenerator.uniqueId()}name@example.com`);
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.email, 'Email có khoảng trắng');
  });

  formTest(...tc('TC_ACCOUNT_009'), async ({ accountPage }) => {
    const newName = 'Nguyễn Thị Hồng Ân';
    await accountPage.setFullName(newName);
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), `Phải có thông báo thành công, validation: ${await accountPage.fieldValidationTexts()}`).toBe(true);
    await accountPage.open();
    await accountPage.ensureFormLoaded();
    expect(await accountPage.fullName.inputValue(), 'Họ tên tiếng Việt phải lưu chính xác').toBe(newName);
  });

  formTest(...tc('TC_ACCOUNT_010'), async ({ accountPage }) => {
    const visited = await accountPage.tabOrder(accountPage.formTabOrderControls());
    const expected = ['password', 'fullName', 'email', 'phone', 'update'];
    expect(visited.filter((v) => expected.includes(v)), `Thứ tự Tab thực tế: ${visited}`).toEqual(expected);
  });

  formTest(...tc('TC_ACCOUNT_011'), async ({ accountPage }) => {
    await accountPage.setPassword('123456');
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), `Cập nhật phải thành công, validation: ${await accountPage.fieldValidationTexts()}`).toBe(true);
  });

  formTest(...tc('TC_ACCOUNT_012'), async ({ accountPage }) => {
    await accountPage.setPassword('123');
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    await accountPage.expectFieldError(accountPage.password, msg.passwordMin);
    expect(await updated(accountPage, 2_000), 'Cập nhật không được thành công').toBe(false);
  });

  formTest(...tc('TC_ACCOUNT_013'), async ({ accountPage }) => {
    await accountPage.setFullName('a1');
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.fullName, 'Họ tên chứa số');
  });

  formTest(...tc('TC_ACCOUNT_014'), async ({ accountPage }) => {
    const newName = 'Nguyễn Hoa';
    await accountPage.setFullName(newName);
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Phải có thông báo thành công').toBe(true);
    await accountPage.open();
    await accountPage.ensureFormLoaded();
    expect(await accountPage.fullName.inputValue(), 'Tên Unicode phải lưu chính xác').toBe(newName);
  });

  formTest(...tc('TC_ACCOUNT_015'), async ({ accountPage }) => {
    for (const field of ['account', 'password', 'fullName', 'email', 'phone'] as const) {
      await expect.soft(accountPage.labelOf(field), `Label ${field} phải có dấu *`).toContainText('*');
    }
  });

  formTest(...tc('TC_ACCOUNT_016'), async ({ accountPage, page }) => {
    await accountPage.setFullName(DEFAULT.fullName);
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Phải có thông báo thành công').toBe(true);
    await page.reload();
    await accountPage.ensureFormLoaded();
    expect(await accountPage.fullName.inputValue(), 'Tên mới phải hiển thị sau F5').toBe(DEFAULT.fullName);
  });

  formTest(...tc('TC_ACCOUNT_017'), async ({ accountPage }) => {
    await accountPage.setEmail(`lan.nguyen${DataGenerator.uniqueId()}@gmail.com`);
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Cập nhật với email hợp lệ phải thành công').toBe(true);
  });

  formTest(...tc('TC_ACCOUNT_018'), async ({ accountPage }) => {
    const invalid = accountData.TC_ACCOUNT_018.invalidEmails.split(',').map((e) => e.replace('{unique}', DataGenerator.uniqueId()));
    for (const raw of invalid) {
      await step(`Email sai định dạng "${raw}"`, async () => {
        await accountPage.setPhone(DEFAULT.phone);
        await accountPage.setEmail(raw);
        await accountPage.clickUpdate();
        await expectRejected(accountPage, accountPage.email, `Email "${raw}"`);
      });
    }
  });

  formTest(...tc('TC_ACCOUNT_020'), async ({ accountPage }) => {
    await accountPage.phone.fill('');
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.phone, 'Số điện thoại trống');
  });

  formTest(...tc('TC_ACCOUNT_021'), async ({ accountPage }) => {
    await accountPage.setPhone('0912345678');
    await accountPage.clickUpdate();
    expect(await updated(accountPage), `Cập nhật phải thành công, validation: ${await accountPage.fieldValidationTexts()}`).toBe(true);
  });

  formTest(...tc('TC_ACCOUNT_022'), async ({ accountPage }) => {
    for (const phone of accountData.TC_ACCOUNT_022.invalidPhones.split(',')) {
      await step(`Số điện thoại sai định dạng "${phone}"`, async () => {
        await accountPage.setPhone(phone);
        await accountPage.clickUpdate();
        await expectRejected(accountPage, accountPage.phone, `Số điện thoại "${phone}"`);
      });
    }
  });

  formTest(...tc('TC_ACCOUNT_023'), async ({ accountPage }) => {
    expect.soft(await accountPage.userTypeText(), 'Loại người dùng hiện tại hiển thị').not.toBe('');
    expect.soft(await accountPage.userType.isEnabled(), 'Mã Loại Người Dùng phải chỉ đọc (khách hàng không được đổi)').toBe(false);
  });

  formTest(...tc('TC_ACCOUNT_024'), async ({ accountPage }) => {
    const email = `a${DataGenerator.uniqueId()}@example.com`;
    await accountPage.fillProfile(DEFAULT.fullName, email, DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Phải có thông báo thành công').toBe(true);
    expect.soft(await accountPage.fullName.inputValue(), 'Họ Tên hiển thị dữ liệu mới').toBe(DEFAULT.fullName);
    expect.soft(await accountPage.email.inputValue(), 'Email hiển thị dữ liệu mới').toBe(email);
    expect.soft(await accountPage.phone.inputValue(), 'Số điện thoại hiển thị dữ liệu mới').toBe(DEFAULT.phone);
  });

  formTest(...tc('TC_ACCOUNT_025'), async ({ accountPage, page }) => {
    const email = `a${DataGenerator.uniqueId()}@example.com`;
    await accountPage.fillProfile(DEFAULT.fullName, email, DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Cập nhật phải thành công trước').toBe(true);
    await page.reload();
    await accountPage.ensureFormLoaded();
    expect.soft(await accountPage.fullName.inputValue(), 'Họ Tên sau F5').toBe(DEFAULT.fullName);
    expect.soft(await accountPage.email.inputValue(), 'Email sau F5').toBe(email);
    expect.soft(await accountPage.phone.inputValue(), 'Số điện thoại sau F5').toBe(DEFAULT.phone);
  });

  formTest(...tc('TC_ACCOUNT_026'), async ({ accountPage }) => {
    const longName = 'A'.repeat(300);
    await accountPage.setFullName(longName);
    await accountPage.setPhone(DEFAULT.phone);
    const typed = await accountPage.fullName.inputValue();
    await accountPage.clickUpdate();
    if (typed.length >= longName.length) {
      const shown = (await accountPage.fieldValidationTexts()).length > 0 || (await accountPage.notify.isVisible(3));
      expect(shown, 'Phải có thông báo lỗi độ dài cho họ tên 300 ký tự').toBe(true);
      expect(await updated(accountPage, 2_000), 'Họ tên 300 ký tự không được lưu').toBe(false);
    }
    await accountPage.expectNoTechnicalError();
  });

  for (const [id, field, payload] of [
    ['TC_ACCOUNT_027', 'fullName', "<script>alert('XSS')</script>"],
    ['TC_ACCOUNT_052', 'email', '"><img src=x onerror=alert(1)>'],
  ] as const) {
    formTest(...tc(id), async ({ accountPage, page }) => {
      const dialogs = trackDialogs(page);
      await accountPage.setPhone(DEFAULT.phone);
      await (field === 'fullName' ? accountPage.setFullName(payload) : accountPage.setEmail(payload));
      await accountPage.clickUpdate();
      await accountPage.notify.isVisible(5);
      expect(dialogs, 'Script không được chạy').toEqual([]);
      await page.reload();
      expect(dialogs, 'Script không được chạy khi dữ liệu hiển thị lại').toEqual([]);
      const injected = await page.evaluate(() => Array.from(document.scripts).some((s) => (s.textContent ?? '').includes('alert(')) || !!document.querySelector('img[src="x"][onerror]'));
      expect(injected, 'Payload phải được escape, không được chèn vào trang').toBe(false);
    });
  }

  formTest(...tc('TC_ACCOUNT_046'), async ({ accountPage }) => {
    await accountPage.setFullName(`Nguyễn ${DataGenerator.uniqueId()}`);
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await accountPage.notify.waitForText('tồn tại', 3_000), 'Email của chính tài khoản không được báo là đã tồn tại').toBe(false);
    expect(await updated(accountPage), 'Cập nhật phải thành công').toBe(true);
  });

  formTest(...tc('TC_ACCOUNT_047'), async ({ accountPage }) => {
    await accountPage.clickUpdate();
    const notice = (await accountPage.notify.isVisible(8)) ? await accountPage.notify.message() : '';
    expect(notice.trim() !== '' || (await accountPage.fieldValidationTexts()).length > 0, 'Hệ thống phải phản hồi (thành công / không có gì thay đổi / thiếu gì)').toBe(true);
    await accountPage.expectNoTechnicalError();
  });

  formTest(...tc('TC_ACCOUNT_048'), async ({ accountPage }) => {
    const d = accountData.TC_ACCOUNT_048;
    await accountPage.setPhone(d.short);
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.phone, '9 chữ số');
    await accountPage.setPhone(d.valid);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), '10 chữ số phải được chấp nhận').toBe(true);
    await accountPage.notify.closeIfPresent();
    await accountPage.setPhone(d.long);
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.phone, '11 chữ số');
  });

  formTest(...tc('TC_ACCOUNT_049'), async ({ accountPage }) => {
    await accountPage.setPhone('+84912345678');
    await accountPage.clickUpdate();
    const accepted = await updated(accountPage);
    const refused = (await accountPage.fieldValidationTexts()).length > 0;
    expect(accepted || refused, 'Hệ thống phải chấp nhận (chuẩn hóa) hoặc từ chối kèm thông báo định dạng rõ ràng').toBe(true);
    await accountPage.expectNoTechnicalError();
  });

  formTest(...tc('TC_ACCOUNT_050'), async ({ accountPage }) => {
    await accountPage.setPhone(' 0912345678 ');
    await accountPage.clickUpdate();
    if (await updated(accountPage)) {
      await accountPage.open();
      await accountPage.ensureFormLoaded();
      const saved = await accountPage.phone.inputValue();
      expect(saved, 'Số điện thoại đã lưu không được chứa khoảng trắng').toBe(saved.trim());
    } else {
      await accountPage.expectFieldError(accountPage.phone);
    }
  });

  formTest(...tc('TC_ACCOUNT_051'), async ({ accountPage }) => {
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.setFullName('    ');
    await accountPage.clickUpdate();
    await expectRejected(accountPage, accountPage.fullName, 'Họ tên chỉ có khoảng trắng');
    await accountPage.setFullName('  Nguyễn Văn A  ');
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Cập nhật phải thành công').toBe(true);
    expect(await accountPage.fullName.inputValue(), 'Tên đã lưu phải được trim').toBe('Nguyễn Văn A');
  });

  formTest(...tc('TC_ACCOUNT_054'), async ({ accountPage }) => {
    expect(await accountPage.password.inputValue(), 'Dữ liệu tài khoản không được trả mật khẩu dạng plaintext (ô Mật Khẩu đang chứa mật khẩu thật)').not.toBe(validUser().password);
  });

  formTest(...tc('TC_ACCOUNT_057'), async ({ accountPage }) => {
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.setFullName(DEFAULT.fullName);
    await accountPage.clickUpdateRepeatedly(5);
    await updated(accountPage);
    const successMessages = (await accountPage.notify.recorded()).filter((t) => t.toLowerCase().includes('thành công')).length;
    expect(successMessages, `Chỉ được xử lý một request (một thông báo), thực tế ${successMessages}`).toBeLessThanOrEqual(1);
    await accountPage.expectNoTechnicalError();
  });

  formTest(...tc('TC_ACCOUNT_058'), async ({ accountPage, page, original }) => {
    await accountPage.setFullName('Nguyễn Văn B');
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await accountPage.open(false);
    await accountPage.ensureFormLoaded();
    expect(await accountPage.fullName.inputValue(), 'Thay đổi chưa lưu không được giữ lại').toBe(original.fullName);
  });

  formTest(...tc('TC_ACCOUNT_059'), async ({ accountPage, home, page }) => {
    const name = 'Nguyễn Văn C';
    await accountPage.setFullName(name);
    await accountPage.setPhone(DEFAULT.phone);
    await accountPage.clickUpdate();
    expect(await updated(accountPage), 'Cập nhật phải thành công trước').toBe(true);
    const immediately = (await home.nav.userName()).toLowerCase() === name.toLowerCase();
    await page.reload();
    await expect.poll(async () => immediately || (await home.nav.userName()).toLowerCase() === name.toLowerCase(), { message: `Tên trên Header phải khớp Họ Tên mới "${name}" (ngay hoặc sau F5)` }).toBe(true);
  });

  test(...tc('TC_ACCOUNT_019'), async ({ auth, accountPage, home }) => {
    const other = await step('Pre-condition: tạo tài khoản khác để lấy email có sẵn', () => auth.registerUser(newUser()));
    await home.open();
    await auth.loginAsValidUser();
    await accountPage.open(false);
    await accountPage.ensureFormLoaded();
    const original = await accountPage.readProfile();
    try {
      await accountPage.setPhone(DEFAULT.phone);
      await accountPage.setEmail(other.email);
      await accountPage.clickUpdate();
      const shown = (await accountPage.notify.waitForText('tồn tại', 10_000)) || (await accountPage.notify.waitForText('đã được sử dụng', 1_000)) || (await accountPage.fieldValidationTexts()).length > 0;
      expect(shown, 'Phải có lỗi "email đã tồn tại"').toBe(true);
      expect(await updated(accountPage, 2_000), 'Cập nhật không được thành công').toBe(false);
    } finally {
      await restoreProfile(accountPage, original);
    }
  });
});

test.describe('TaiKhoanLichSuDatVe', () => {
  historyTest(...tc('TC_ACCOUNT_029'), async ({ accountPage }) => {
    expect.soft(await accountPage.isHistoryTitleDisplayed(), 'Tiêu đề "Lịch sử đặt vé"').toBe(true);
    expect.soft(await accountPage.ticketCount(), 'Vé đã đặt của người dùng phải được liệt kê').toBeGreaterThan(0);
  });

  historyTest(...tc('TC_ACCOUNT_030'), async ({ accountPage }) => {
    const tickets = await accountPage.tickets();
    expect(tickets.length, 'Cần ít nhất một vé').toBeGreaterThan(0);
    const problems = tickets.map((rows, i) => `#${i}: ${rows.join(' | ')}`).filter((_, i) => !/Ngày đặt:.*Tên phim:.*Thời lượng:.*Giá vé:.*Rạp \d+.*Ghế số:/s.test(tickets[i].join(' | ')));
    expect(problems, 'Vé thiếu trường (Ngày đặt, Tên phim, Thời lượng, Giá vé, Cụm rạp, Rạp, Ghế số)').toEqual([]);
  });

  historyTest(...tc('TC_ACCOUNT_031'), async ({ accountPage }) => {
    const tickets = await accountPage.tickets();
    expect(tickets.length, 'Cần ít nhất một vé').toBeGreaterThan(0);
    const invalid = tickets.map((rows) => rows[0]).filter((d) => !/^Ngày đặt:\s*\d{2}-\d{2}-\d{4}\s*\|\s*\d{2}:\d{2}$/.test(d));
    expect(invalid, 'Ngày đặt không đúng định dạng dd-MM-yyyy | HH:mm').toEqual([]);
  });

  historyTest2(...tc('TC_ACCOUNT_032'), async ({ accountPage }) => {
    const tickets = await accountPage.tickets();
    expect(tickets.length, 'Cần ít nhất 2 vé').toBeGreaterThan(1);
    const parse = (s: string): number => {
      const m = /(\d{2})-(\d{2})-(\d{4})\s*\|\s*(\d{2}):(\d{2})/.exec(s)!;
      return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5])).getTime();
    };
    const times = tickets.map((rows) => parse(rows[0]));
    const wrong = times.map((t, i) => (i > 0 && t < times[i - 1] ? `${tickets[i][0]} sớm hơn ${tickets[i - 1][0]}` : '')).filter(Boolean);
    expect(wrong, 'Vé phải sắp xếp theo thời gian đặt (mới nhất ở cuối)').toEqual([]);
  });

  test(...tc('TC_ACCOUNT_033'), async ({ auth, accountPage }) => {
    const user = await auth.registerUser(newUser());
    await auth.loginSuccessfully(user.account, user.password);
    await accountPage.open();
    expect.soft(await accountPage.ticketCount(), 'Không có vé nào').toBe(0);
    expect.soft(await accountPage.isHistoryTitleDisplayed(), 'Màn hình lịch sử vẫn hiển thị (trống hoặc có thông báo)').toBe(true);
    await accountPage.expectNoTechnicalError();
  });

  historyTest(...tc('TC_ACCOUNT_035'), async ({ accountPage }) => {
    const tickets = await accountPage.tickets();
    expect(tickets.length, 'Cần ít nhất một vé').toBeGreaterThan(0);
    const invalid = tickets.map((rows) => rows.join(' | ')).filter((t) => { const m = /Giá vé:\s*(\d+)\s*VND/.exec(t.replace(/\|/g, ' ')); return !m || Number(m[1]) <= 0; });
    expect(invalid, 'Mỗi vé phải hiển thị giá riêng bằng VND').toEqual([]);
  });

  test(...tc('TC_ACCOUNT_036'), async ({ accountPage, loginPage, page }) => {
    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await accountPage.waitForPageLoad();
    const asked = (await loginPage.isFormVisible()) || (await accountPage.notify.isVisible(5)) || !page.url().includes('/account');
    expect.soft(await accountPage.ticketCount(), 'Không được hiển thị vé cho khách').toBe(0);
    expect.soft(asked, `Khách phải được chuyển tới đăng nhập hoặc được yêu cầu đăng nhập, URL ${page.url()}`).toBe(true);
  });

  historyTest(...tc('TC_ACCOUNT_037'), async ({ accountPage, page }) => {
    const close = page.locator('.ant-modal-close, .swal2-close, button.close, [aria-label="Close"], [aria-label="close"]').first();
    expect(await accountPage.isHistoryTitleDisplayed(), 'Pre-condition: màn hình Lịch sử đặt vé hiển thị').toBe(true);
    expect(await close.isVisible(), 'Không có nút đóng (X): Lịch sử đặt vé không phải popup như đặc tả (lệch giữa Excel và website)').toBe(true);
  });

  historyTest(...tc('TC_ACCOUNT_038'), async ({ accountPage }) => {
    await accountPage.scrollToBottom();
    expect.soft(await accountPage.hasHorizontalScrollbar(), 'Không tràn ngang').toBe(false);
    expect.soft(await accountPage.ticketCount(), 'Tất cả vé vẫn nằm trong danh sách').toBeGreaterThan(0);
    await accountPage.scrollToTop();
    expect.soft(await accountPage.isHistoryTitleDisplayed(), 'Tiêu đề hiển thị ở đầu trang').toBe(true);
  });

  historyTest(...tc('TC_ACCOUNT_039'), async ({ auth, accountPage, home }) => {
    const ticketsOfA = await accountPage.tickets();
    await auth.logout();
    const userB = await auth.registerUser(newUser());
    await auth.loginSuccessfully(userB.account, userB.password);
    await accountPage.open();
    const ticketsOfB = await accountPage.tickets();
    expect(await home.nav.isLoggedIn()).toBe(true);
    const shared = ticketsOfB.filter((b) => ticketsOfA.some((a) => JSON.stringify(a) === JSON.stringify(b)));
    expect.soft(ticketsOfA.length, 'User A cần có lịch sử để so sánh').toBeGreaterThan(0);
    expect.soft(shared, 'Mỗi tài khoản chỉ được thấy lịch sử của mình, nhưng user B thấy vé của user A').toEqual([]);
  });

  const colorOf = (color: string): number[] => (/(\d+)\D+(\d+)\D+(\d+)/.exec(color) ?? ['0', '0', '0', '0']).slice(1, 4).map(Number);

  historyTest(...tc('TC_ACCOUNT_040'), async ({ accountPage }) => {
    expect(await accountPage.ticketCount(), 'Cần một vé').toBeGreaterThan(0);
    const color = await accountPage.rowColor(0, 3);
    const [r, g, b] = colorOf(color);
    expect(g > r && g > b, `Tên cụm rạp phải màu xanh lá, màu thực tế ${color}`).toBe(true);
  });

  historyTest(...tc('TC_ACCOUNT_041'), async ({ accountPage }) => {
    expect(await accountPage.ticketCount(), 'Cần một vé').toBeGreaterThan(0);
    const color = await accountPage.rowColor(0, 1);
    const [r, g, b] = colorOf(color);
    expect(r > g && r > b, `Tên phim phải màu đỏ, màu thực tế ${color}`).toBe(true);
  });

  historyTest(...tc('TC_ACCOUNT_043'), async ({ accountPage, home, page }) => {
    const before = await accountPage.tickets();
    await page.reload();
    await accountPage.ensureLoaded();
    expect.soft(await accountPage.tickets(), 'Lịch sử phải giống hệt sau F5').toEqual(before);
    expect.soft(await home.nav.isLoggedIn(), 'Người dùng vẫn đăng nhập').toBe(true);
  });

  historyTest(...tc('TC_ACCOUNT_044'), async ({ accountPage }) => {
    const tickets = await accountPage.tickets();
    expect(tickets.length, 'Cần ít nhất một vé').toBeGreaterThan(0);
    const durationOf = new Map<string, string>();
    const problems: string[] = [];
    for (const rows of tickets) {
      const title = rows[1].replace('Tên phim:', '').trim();
      const m = /Thời lượng:\s*(\d+)\s*phút/.exec(rows[2]);
      if (!m) problems.push(`${title}: thời lượng "${rows[2]}" không có đơn vị "phút"`);
      else if (durationOf.has(title) && durationOf.get(title) !== m[1]) problems.push(`${title}: thời lượng khác nhau giữa các vé`);
      else durationOf.set(title, m[1]);
    }
    expect(problems, 'Lỗi thời lượng').toEqual([]);
  });

  test(...tc('TC_ACCOUNT_045'), async ({ auth, accountPage, purchase }) => {
    test.skip(!env.bookingEnabled, 'BOOKING_ENABLED=false');
    test.setTimeout(180_000);
    await registerAndLogin(auth);
    await purchase.openBest();
    const seat = await purchase.findFreeSeat(0);
    await purchase.clickSeat(seat);
    const payable = await purchase.total();
    expect(payable, 'Pre-condition: tổng tiền phải thanh toán').toBeGreaterThan(0);
    await purchase.clickBook();
    expect(await purchase.notify.waitForText('Đặt vé thành công', 15_000), 'Đặt vé phải thành công').toBe(true);
    await purchase.notify.closeIfPresent();
    await accountPage.open();
    const tickets = await accountPage.tickets();
    expect(tickets.length, 'Lịch sử phải có vé').toBeGreaterThan(0);
    const last = tickets[tickets.length - 1].join(' ');
    const match = /Giá vé:\s*(\d+)/.exec(last);
    expect(match, `Vé phải có trường Giá vé: ${last}`).not.toBeNull();
    expect(Number(match![1]), 'Giá vé phải bằng số tiền phải thanh toán').toBe(payable);
  });

  test(...tc('TC_ACCOUNT_061'), async ({ auth, accountPage, page }) => {
    test.skip(!env.bookingEnabled, 'TC này tạo vé thật: đặt BOOKING_ENABLED=true trong .env để chạy');
    const fresh = await auth.registerUser(newUser());
    await auth.loginSuccessfully(fresh.account, fresh.password);
    const purchase = new PurchasePage(page);
    for (let i = 0; i < 3; i++) {
      await purchase.openBest();
      await purchase.clickSeat(await purchase.findSeat('normal', 0));
      await purchase.clickBook();
      expect(await purchase.notify.waitForText('Đặt vé thành công', 15_000), `Lần đặt #${i + 1} phải thành công`).toBe(true);
      await purchase.notify.closeIfPresent();
    }
    await accountPage.open();
    expect(await accountPage.ticketCount(), 'Lịch sử phải liệt kê đúng 3 vé').toBe(3);
  });
});

void includesText;
