import { installNotificationRecorder } from '../src/components/notification.component';
import { HomePage } from '../src/pages/home.page';
import { evidence, expect, step, test } from '../src/fixtures/base.test';
import { LOGIN_API, trackDialogs, trackRequests, trackServerErrors } from '../src/utils/network';
import { caseData, msg, registerData, tc, validUser } from '../src/utils/test-data';
import { includesText, norm, TECHNICAL_ERRORS } from '../src/utils/text';

test.describe('DangNhap', () => {
  test.beforeEach(async ({ auth }) => {
    await auth.openLogin();
  });

  test(...tc('TC_DANGNHAP_001'), async ({ loginPage, page }) => {
    await step('Quan sát màn hình Đăng nhập', async () => {
      await expect(loginPage.title).toBeVisible();
      await expect(loginPage.account).toBeVisible();
      await expect(loginPage.password).toBeVisible();
      await expect(loginPage.rememberLabel).toBeVisible();
      await expect(loginPage.submitButton).toBeVisible();
      await expect(loginPage.registerLink).toBeVisible();
    });
    await evidence(page, 'Màn hình Đăng nhập');
  });

  test(...tc('TC_DANGNHAP_002'), async ({ loginPage }) => {
    await expect(loginPage.title).toHaveText('Đăng nhập');
  });

  test(...tc('TC_DANGNHAP_003'), async ({ loginPage }) => {
    await expect(loginPage.account).toBeVisible();
    await expect(loginPage.fieldLabel(loginPage.account)).toContainText('Tài Khoản');
    await expect(loginPage.fieldLabel(loginPage.account)).toContainText('*');
  });

  test(...tc('TC_DANGNHAP_004'), async ({ loginPage }) => {
    await expect(loginPage.password).toBeVisible();
    await expect(loginPage.fieldLabel(loginPage.password)).toContainText('Mật Khẩu');
    await expect(loginPage.fieldLabel(loginPage.password)).toContainText('*');
    expect(await loginPage.isPasswordEyeVisible(), 'Icon ẩn/hiện mật khẩu').toBe(true);
  });

  test(...tc('TC_DANGNHAP_005'), async ({ loginPage }) => {
    await expect(loginPage.rememberLabel).toBeVisible();
    await expect(loginPage.rememberCheckbox).not.toBeChecked();
  });

  test(...tc('TC_DANGNHAP_006'), async ({ loginPage }) => {
    await expect(loginPage.submitButton).toBeVisible();
    await expect(loginPage.submitButton).toBeEnabled();
    await expect(loginPage.submitButton).toHaveText(/đăng nhập/i);
  });

  test(...tc('TC_DANGNHAP_007'), async ({ loginPage, registerPage }) => {
    await step('Click link Đăng ký', () => loginPage.goToRegister());
    await registerPage.expectFormVisible();
  });

  test(...tc('TC_DANGNHAP_008', '@smoke'), async ({ loginPage, home }) => {
    const user = validUser();
    await step('Nhập tài khoản/mật khẩu hợp lệ, nhấn ĐĂNG NHẬP', () => loginPage.login(user.account, user.password));
    await step(`VP: hiển thị "${msg.loginSuccess}" và header chuyển sang trạng thái đã đăng nhập`, async () => {
      await loginPage.notify.expectText(msg.loginSuccess);
      await loginPage.notify.closeIfPresent();
      await home.nav.expectLoggedIn();
    });
  });

  test(...tc('TC_DANGNHAP_009'), async ({ loginPage, home }) => {
    const user = validUser();
    const data = caseData('login', 'TC_DANGNHAP_009');
    await step('Nhập tài khoản đúng, mật khẩu sai', () => loginPage.login(user.account, data.password));
    await loginPage.notify.expectText(msg.loginFail);
    await loginPage.notify.expectNoText(msg.loginSuccess);
    expect(await home.nav.isLoggedIn()).toBe(false);
  });

  test(...tc('TC_DANGNHAP_010'), async ({ loginPage, home }) => {
    const data = caseData('login', 'TC_DANGNHAP_010');
    await step('Nhập tài khoản không tồn tại', () => loginPage.login(data.account, data.password));
    await loginPage.notify.expectText(msg.loginFail);
    expect(await home.nav.isLoggedIn()).toBe(false);
  });

  test(...tc('TC_DANGNHAP_011'), async ({ loginPage }) => {
    await loginPage.password.fill(validUser().password);
    await step('Để trống Tài Khoản, nhấn ĐĂNG NHẬP', () => loginPage.submit());
    await loginPage.expectFieldError(loginPage.account, msg.required);
    await loginPage.notify.expectNoText(msg.loginSuccess);
  });

  test(...tc('TC_DANGNHAP_012'), async ({ loginPage }) => {
    await loginPage.account.fill(validUser().account);
    await step('Để trống Mật Khẩu, nhấn ĐĂNG NHẬP', () => loginPage.submit());
    await loginPage.expectFieldError(loginPage.password, msg.required);
    await loginPage.notify.expectNoText(msg.loginSuccess);
  });

  test(...tc('TC_DANGNHAP_013'), async ({ loginPage }) => {
    await step('Để trống cả hai trường, nhấn ĐĂNG NHẬP', () => loginPage.submit());
    await loginPage.expectFieldError(loginPage.account, msg.required);
    await loginPage.expectFieldError(loginPage.password, msg.required);
  });

  test(...tc('TC_DANGNHAP_014'), async ({ loginPage, home, page }) => {
    const data = caseData('login', 'TC_DANGNHAP_014');
    await step('Nhập Tài khoản chỉ gồm khoảng trắng', () => loginPage.login(data.account, validUser().password));
    const outcome = await loginPage.waitForOutcome();
    await evidence(page, 'Đăng nhập với tài khoản toàn dấu cách');
    expect(includesText(outcome.notices, msg.loginSuccess), 'Không được đăng nhập bằng tài khoản chỉ có dấu cách').toBe(false);
    expect(await home.nav.isLoggedIn()).toBe(false);
    expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
  });

  test(...tc('TC_DANGNHAP_015'), async ({ loginPage, home }) => {
    const data = caseData('login', 'TC_DANGNHAP_015');
    await step('Nhập Mật Khẩu chỉ gồm khoảng trắng', () => loginPage.login(validUser().account, data.spacesPassword));
    const outcome = await loginPage.waitForOutcome();
    expect(includesText(outcome.notices, msg.loginSuccess), 'Không được đăng nhập bằng mật khẩu chỉ có dấu cách').toBe(false);
    expect(await home.nav.isLoggedIn()).toBe(false);
    expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
  });

  test(...tc('TC_DANGNHAP_016'), async ({ loginPage }) => {
    const { account } = validUser();
    await loginPage.account.fill(account);
    await expect(loginPage.account).toHaveValue(account);
  });

  test(...tc('TC_DANGNHAP_017'), async ({ loginPage }) => {
    const { password } = validUser();
    await loginPage.password.fill(password);
    await expect(loginPage.password).toHaveValue(password);
    await expect(loginPage.password).toHaveAttribute('type', 'password');
  });

  test(...tc('TC_DANGNHAP_018'), async ({ loginPage }) => {
    await loginPage.password.fill(validUser().password);
    await step('Nhấn icon mắt', () => loginPage.togglePasswordEye());
    await expect(loginPage.password).toHaveAttribute('type', 'text');
    await step('Nhấn lại icon mắt', () => loginPage.togglePasswordEye());
    await expect(loginPage.password).toHaveAttribute('type', 'password');
  });

  test(...tc('TC_DANGNHAP_029'), async ({ loginPage }) => {
    await loginPage.password.fill(validUser().password);
    expect(await loginPage.passwordType()).toBe('password');
  });

  test(...tc('TC_DANGNHAP_038'), async ({ loginPage }) => {
    await step('Click label "Nhớ tài khoản"', () => loginPage.rememberLabel.click());
    await expect(loginPage.rememberCheckbox).toBeChecked();
    await step('Click label lần nữa', () => loginPage.rememberLabel.click());
    await expect(loginPage.rememberCheckbox).not.toBeChecked();
  });

  test(...tc('TC_DANGNHAP_032'), async ({ loginPage }) => {
    const visited = await step('Nhấn Tab liên tục từ ô Tài Khoản', () => loginPage.tabOrder(loginPage.tabOrderControls()));
    expect(visited).toEqual(['account', 'password', 'remember', 'submit', 'registerLink']);
  });

  test(...tc('TC_DANGNHAP_033'), async ({ loginPage, page }) => {
    for (const size of [{ width: 1366, height: 768 }, { width: 768, height: 1024 }, { width: 375, height: 667 }]) {
      await step(`Viewport ${size.width}x${size.height}`, async () => {
        await page.setViewportSize(size);
        await expect(loginPage.account).toBeVisible();
        await expect(loginPage.password).toBeVisible();
        await expect(loginPage.submitButton).toBeVisible();
        expect(await loginPage.hasHorizontalOverflow()).toBe(false);
      });
    }
  });

  test(...tc('TC_DANGNHAP_034'), async ({ loginPage, home }, testInfo) => {
    testInfo.annotations.push({ type: 'browser', description: `Chạy trên project ${testInfo.project.name} (Chrome)` });
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await home.nav.expectLoggedIn();
  });

  test(...tc('TC_DANGNHAP_035'), async ({ loginPage, home }, testInfo) => {
    testInfo.annotations.push({ type: 'browser', description: `Chạy trên project ${testInfo.project.name}; chạy lại bằng --project=msedge để kiểm tra Edge` });
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await home.nav.expectLoggedIn();
  });

  test(...tc('TC_DANGNHAP_036'), async ({ loginPage }) => {
    await step('Nhấn ĐĂNG NHẬP khi để trống', () => loginPage.submit());
    await loginPage.expectFieldError(loginPage.account);
    expect(await loginPage.isUnobstructed(loginPage.account)).toBe(true);
    expect(await loginPage.isUnobstructed(loginPage.submitButton)).toBe(true);
    expect(await loginPage.hasHorizontalOverflow()).toBe(false);
  });

  test(...tc('TC_DANGNHAP_037'), async ({ loginPage }) => {
    const tag = await loginPage.activeTag();
    const accountFocused = await loginPage.account.evaluate((el) => el === document.activeElement);
    expect(accountFocused || tag === 'body').toBe(true);
  });

  test(...tc('TC_DANGNHAP_039'), async ({ loginPage, page }) => {
    const requests = trackRequests(page, LOGIN_API);
    await step('Nhấn ĐĂNG NHẬP khi chưa nhập dữ liệu', () => loginPage.submit());
    await loginPage.expectFieldError(loginPage.account, msg.required);
    expect(requests, 'Không được gửi request đăng nhập với dữ liệu rỗng').toHaveLength(0);
  });

  test(...tc('TC_DANGNHAP_040'), async ({ loginPage }) => {
    const { account } = validUser();
    await loginPage.account.fill(account);
    await step('Để trống Mật Khẩu, nhấn ĐĂNG NHẬP', () => loginPage.submit());
    await loginPage.expectFieldError(loginPage.password, msg.required);
    await expect(loginPage.account).toHaveValue(account);
  });

  test(...tc('TC_DANGNHAP_019'), async ({ loginPage, auth }) => {
    const user = validUser();
    await loginPage.account.fill(user.account);
    await loginPage.password.fill(user.password);
    await step('Tick "Nhớ tài khoản" và đăng nhập', async () => {
      await loginPage.tickRemember();
      await loginPage.submit();
      await loginPage.notify.expectText(msg.loginSuccess);
      await loginPage.notify.closeIfPresent();
    });
    await step('Đăng xuất rồi mở lại màn hình Login', async () => {
      await auth.logout();
      await auth.openLogin();
    });
    await expect(loginPage.account).toHaveValue(user.account);
  });

  test(...tc('TC_DANGNHAP_020'), async ({ loginPage, auth }) => {
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    await step('Đăng xuất rồi mở lại màn hình Login', async () => {
      await auth.logout();
      await auth.openLogin();
    });
    await expect(loginPage.account).toHaveValue('');
  });

  test(...tc('TC_DANGNHAP_021'), async ({ loginPage, home }) => {
    const user = validUser();
    await loginPage.account.fill(user.account);
    await loginPage.password.fill(user.password);
    await step('Nhấn Enter', () => loginPage.submitByEnter());
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    await home.nav.expectLoggedIn();
  });

  test(...tc('TC_DANGNHAP_044'), async ({ loginPage, home, page }) => {
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    const name = await home.nav.userName();
    await step('Nhấn F5/Refresh', () => page.reload());
    await step('VP: vẫn ở trạng thái đăng nhập, header hiển thị tên người dùng', async () => {
      await home.nav.expectLoggedIn();
      if (name) await home.nav.expectHeaderContains(name);
    });
  });

  test(...tc('TC_DANGNHAP_045'), async ({ loginPage, context, home }) => {
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    await step('Mở Tab 2 cùng phiên trình duyệt', async () => {
      const tab2 = await context.newPage();
      const home2 = new HomePage(tab2);
      await home2.open();
      await home2.nav.expectLoggedIn();
    });
    await home.nav.expectLoggedIn();
  });

  test(...tc('TC_DANGNHAP_047'), async ({ loginPage, home, page }) => {
    const loginUrl = page.url();
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    const serverErrors = trackServerErrors(page);
    await step('Truy cập lại URL màn hình Đăng nhập khi đã đăng nhập', () => page.goto(loginUrl, { waitUntil: 'domcontentloaded' }));
    await step('VP: không đăng nhập chồng lên phiên, giao diện hợp lý', async () => {
      await home.nav.expectLoggedIn();
      expect(await serverErrors.errors()).toEqual([]);
      expect((await home.bodyText()).trim().length).toBeGreaterThan(0);
    });
  });

  for (const [id, field] of [['TC_DANGNHAP_022', 'account'], ['TC_DANGNHAP_023', 'password']] as const) {
    test(...tc(id), async ({ loginPage, page }) => {
      const serverErrors = trackServerErrors(page);
      const data = caseData('login', id);
      const user = validUser();
      const input = { account: data.account ?? user.account, password: data.password ?? user.password };
      await step(`Nhập ${field} dài 300 ký tự`, async () => {
        await loginPage.account.fill(input.account);
        await loginPage.password.fill(input.password);
      });
      const actual = field === 'account' ? await loginPage.account.inputValue() : await loginPage.password.inputValue();
      if (actual.length < input[field].length) return;
      await loginPage.submit();
      const outcome = await loginPage.waitForOutcome();
      expect(includesText(outcome.notices, msg.loginSuccess)).toBe(false);
      expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
      expect(await serverErrors.errors()).toEqual([]);
    });
  }

  test(...tc('TC_DANGNHAP_024'), async ({ loginPage, page }) => {
    const serverErrors = trackServerErrors(page);
    const data = caseData('login', 'TC_DANGNHAP_024');
    await loginPage.login(data.account, validUser().password);
    const outcome = await loginPage.waitForOutcome();
    expect(includesText(outcome.notices, msg.loginSuccess)).toBe(false);
    const text = norm([...outcome.notices, await loginPage.bodyText()].join(' '));
    for (const keyword of TECHNICAL_ERRORS) expect(text).not.toContain(keyword);
    expect(await serverErrors.errors()).toEqual([]);
  });

  test(...tc('TC_DANGNHAP_025'), async ({ loginPage, auth, home }, testInfo) => {
    const { password } = caseData('login', 'TC_DANGNHAP_025');
    const user = await step('Pre-condition: tạo tài khoản có mật khẩu chữ hoa/thường', () =>
      auth.registerUser({ ...registerData(), password, confirmPassword: password }));
    await home.open();
    await auth.openLogin();
    const swapped = [...user.password].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');
    expect(swapped).not.toBe(user.password);
    await step('Nhập mật khẩu sai khác hoa/thường', () => loginPage.login(user.account, swapped));
    const outcome = await loginPage.waitForOutcome();
    const accepted = includesText(outcome.notices, msg.loginSuccess);
    const rejected = includesText(outcome.notices, msg.loginFail);
    expect(accepted || rejected, `Phải có kết quả xác thực rõ ràng: ${JSON.stringify(outcome)}`).toBe(true);
    if (accepted) testInfo.annotations.push({ type: 'security-risk', description: 'Mật khẩu KHÔNG phân biệt hoa/thường (đăng nhập được khi đổi hoa/thường) – cần xác nhận với đặc tả' });
  });

  test(...tc('TC_DANGNHAP_026'), async ({ loginPage, page }) => {
    const serverErrors = trackServerErrors(page);
    const user = validUser();
    await step('Nhập Tài Khoản có khoảng trắng đầu/cuối', () => loginPage.login(` ${user.account} `, user.password));
    const outcome = await loginPage.waitForOutcome();
    expect(outcome.notices.length + outcome.fieldErrors.length, 'Hệ thống phải phản hồi (thành công do trim hoặc báo lỗi)').toBeGreaterThan(0);
    expect(await serverErrors.errors()).toEqual([]);
  });

  test(...tc('TC_DANGNHAP_041'), async ({ loginPage, auth, home }) => {
    const { password } = caseData('login', 'TC_DANGNHAP_041');
    const user = await step('Pre-condition: tạo tài khoản chữ thường', () =>
      auth.registerUser({ ...registerData(), password, confirmPassword: password }));
    await home.open();
    await auth.openLogin();
    await step('Đăng nhập với Tài Khoản viết HOA', () => loginPage.login(user.account.toUpperCase(), user.password));
    await loginPage.notify.expectText(msg.loginSuccess);
  });

  test(...tc('TC_DANGNHAP_042'), async ({ loginPage, auth, home }) => {
    const user = await auth.registerUser(registerData());
    await home.open();
    await auth.openLogin();
    await step('Đăng nhập bằng Email thay cho Tài Khoản', () => loginPage.login(user.email, user.password));
    await loginPage.notify.expectText(msg.loginFail);
  });

  test(...tc('TC_DANGNHAP_049'), async ({ loginPage, auth, home }) => {
    const data = caseData('login', 'TC_DANGNHAP_049');
    const user = await auth.registerUser({ ...registerData(), password: data.password, confirmPassword: data.password });
    await home.open();
    await auth.openLogin();
    await step('Đăng nhập với mật khẩu Unicode/ký tự đặc biệt', () => loginPage.login(user.account, data.password));
    await loginPage.notify.expectText(msg.loginSuccess);
  });

  test(...tc('TC_DANGNHAP_048'), async ({ loginPage, page }) => {
    const serverErrors = trackServerErrors(page);
    const user = validUser();
    await step('Dán Tài Khoản/Mật Khẩu có ký tự xuống dòng/tab', async () => {
      await loginPage.pasteInto(loginPage.account, `${user.account}\n`);
      await loginPage.pasteInto(loginPage.password, `${user.password}\t`);
      await loginPage.submit();
    });
    const outcome = await loginPage.waitForOutcome();
    expect(outcome.notices.length + outcome.fieldErrors.length).toBeGreaterThan(0);
    expect(await serverErrors.errors()).toEqual([]);
  });

  test(...tc('TC_DANGNHAP_030'), async ({ loginPage, page }) => {
    const serverErrors = trackServerErrors(page);
    const data = caseData('login', 'TC_DANGNHAP_030');
    await step('Nhập payload SQL Injection', () => loginPage.login(data.account, data.password));
    const outcome = await loginPage.waitForOutcome();
    expect(includesText(outcome.notices, msg.loginSuccess), 'SQL Injection không được bypass đăng nhập').toBe(false);
    const text = norm([...outcome.notices, await loginPage.bodyText()].join(' '));
    for (const keyword of TECHNICAL_ERRORS) expect(text).not.toContain(keyword);
    expect(await serverErrors.errors()).toEqual([]);
  });

  test(...tc('TC_DANGNHAP_031'), async ({ loginPage, page }) => {
    const dialogs = trackDialogs(page);
    const data = caseData('login', 'TC_DANGNHAP_031');
    await step('Nhập payload XSS', () => loginPage.login(data.account, data.password));
    const outcome = await loginPage.waitForOutcome();
    expect(dialogs, 'alert() đã chạy => XSS').toEqual([]);
    expect(includesText(outcome.notices, msg.loginSuccess)).toBe(false);
  });

  test(...tc('TC_DANGNHAP_027'), async ({ loginPage, page }) => {
    const requests = trackRequests(page, LOGIN_API);
    const user = validUser();
    await loginPage.account.fill(user.account);
    await loginPage.password.fill(user.password);
    await step('Click ĐĂNG NHẬP liên tục 5 lần', () => loginPage.submitRepeatedly(5));
    await loginPage.notify.expectText(msg.loginSuccess);
    expect(requests.length, `Số request đăng nhập: ${requests.length}`).toBeLessThanOrEqual(1);
  });

  test(...tc('TC_DANGNHAP_028'), async ({ loginPage, context }) => {
    const user = validUser();
    await loginPage.account.fill(user.account);
    await loginPage.password.fill(user.password);
    await context.setOffline(true);
    try {
      await step('Ngắt mạng rồi nhấn ĐĂNG NHẬP', () => loginPage.submit());
      const outcome = await loginPage.waitForOutcome();
      expect(includesText(outcome.notices, msg.loginSuccess)).toBe(false);
      expect(outcome.notices.length + outcome.fieldErrors.length, 'Phải có thông báo lỗi kết nối').toBeGreaterThan(0);
    } finally {
      await context.setOffline(false);
    }
  });

  test(...tc('TC_DANGNHAP_043'), async ({ loginPage, home }, testInfo) => {
    const wrong = caseData('login', 'TC_DANGNHAP_043').wrongPasswords.split(',');
    const user = validUser();
    for (const [index, password] of wrong.entries()) {
      await step(`Lần ${index + 1}: đăng nhập sai mật khẩu`, async () => {
        await loginPage.account.fill(user.account);
        await loginPage.password.fill(password);
        await loginPage.submit();
        await loginPage.notify.expectText(msg.loginFail);
      });
    }
    await step('Thử lại bằng mật khẩu đúng', async () => {
      await loginPage.account.fill(user.account);
      await loginPage.password.fill(user.password);
      await loginPage.submit();
      const outcome = await loginPage.waitForOutcome();
      if (includesText(outcome.notices, msg.loginSuccess) || (await home.nav.isLoggedIn())) {
        testInfo.annotations.push({ type: 'security-risk', description: 'Không có cơ chế khóa tạm/captcha/delay sau 5 lần sai mật khẩu (brute-force)' });
      }
    });
  });

  test(...tc('TC_DANGNHAP_050'), async ({ loginPage, home, page }) => {
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    await step('Xóa token trong Storage (không refresh)', () => home.clearAuthData());
    await step('Mở lại trang (yêu cầu xác thực)', () => page.reload());
    await step('VP: không trang trắng, không lộ dữ liệu tài khoản, yêu cầu đăng nhập lại', async () => {
      const text = norm(await home.bodyText());
      expect(text.length).toBeGreaterThan(0);
      for (const keyword of TECHNICAL_ERRORS) expect(text).not.toContain(keyword);
      await home.nav.expectLoggedOut();
    });
  });

  test(...tc('TC_DANGNHAP_051'), async ({ loginPage, browser, home, baseURL }) => {
    const user = validUser();
    await loginPage.login(user.account, user.password);
    await loginPage.notify.expectText(msg.loginSuccess);
    await loginPage.notify.closeIfPresent();
    const second = await browser.newContext({ viewport: { width: 1366, height: 768 }, baseURL });
    try {
      await step('Đăng nhập cùng tài khoản ở trình duyệt/phiên thứ 2', async () => {
        const page2 = await second.newPage();
        await installNotificationRecorder(page2);
        const home2 = new HomePage(page2);
        await home2.open();
        await home2.nav.goToLogin();
        await page2.locator('#taiKhoan').fill(user.account);
        await page2.locator('#matKhau').fill(user.password);
        await page2.getByRole('button', { name: /^đăng nhập$/i }).click();
        await home2.notify.expectText(msg.loginSuccess);
      });
      await step('VP: phiên 1 vẫn hoạt động nhất quán, không lỗi', async () => {
        const text = norm(await home.bodyText());
        for (const keyword of TECHNICAL_ERRORS) expect(text).not.toContain(keyword);
      });
    } finally {
      await second.close();
    }
  });

  test(...tc('TC_DANGNHAP_052'), async ({ loginPage, page }) => {
    const user = validUser();
    await loginPage.account.fill(user.account);
    await loginPage.password.fill(user.password);
    const [request] = await Promise.all([
      page.waitForRequest((r) => ['xhr', 'fetch'].includes(r.resourceType()) && LOGIN_API.test(r.url())),
      loginPage.submit(),
    ]);
    await step('VP: dùng HTTPS + POST, mật khẩu không nằm trên URL', async () => {
      expect(request.url().startsWith('https://')).toBe(true);
      expect(request.method()).toBe('POST');
      expect(request.url()).not.toContain(encodeURIComponent(user.password));
      expect(page.url()).not.toContain(user.password);
    });
  });
});
