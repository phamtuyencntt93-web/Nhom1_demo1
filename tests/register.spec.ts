import { UserData } from '../src/models/user';
import { evidence, expect, step, test } from '../src/fixtures/base.test';
import { REGISTER_API, trackDialogs, trackRequests, trackServerErrors } from '../src/utils/network';
import { caseData, msg, newUser, registerData, tc } from '../src/utils/test-data';
import { includesText, norm, TECHNICAL_ERRORS } from '../src/utils/text';

test.describe('DangKyTaiKhoan', () => {
  test.beforeEach(async ({ auth }) => {
    await auth.openRegister();
  });

  const successCases = ['TC_DANGKY_001', 'TC_DANGKY_015', 'TC_DANGKY_025', 'TC_DANGKY_045', 'TC_DANGKY_047', 'TC_DANGKY_050', 'TC_DANGKY_052', 'TC_DANGKY_057', 'TC_DANGKY_035'];
  for (const id of successCases) {
    test(...tc(id, ...(id === 'TC_DANGKY_001' ? ['@smoke'] : [])), async ({ registerPage, auth, page }) => {
      const user = registerData(id);
      await step(`Nhập dữ liệu hợp lệ (${user.account}) và nhấn ĐĂNG KÝ`, () => registerPage.register(user));
      await step(`VP: hiển thị "${msg.registerSuccess}"`, () => registerPage.notify.expectText(msg.registerSuccess));
      await evidence(page, 'Đăng ký thành công');
      await registerPage.notify.closeIfPresent();
      await step('VP: tài khoản vừa tạo đăng nhập được', async () => {
        await auth.loginSuccessfully(user.account, user.password);
      });
    });
  }

  test(...tc('TC_DANGKY_044'), async ({ registerPage }) => {
    const user = registerData('TC_DANGKY_044');
    await step('Nhập Tài khoản 1 ký tự + dữ liệu hợp lệ, nhấn ĐĂNG KÝ', () => registerPage.register(user));
    const outcome = await registerPage.waitForOutcome();
    expect(includesText(outcome.notices, msg.registerSuccess) || includesText(outcome.notices, msg.accountExists), JSON.stringify(outcome)).toBe(true);
  });

  test(...tc('TC_DANGKY_049'), async ({ registerPage, page, auth }) => {
    const requests = trackRequests(page, REGISTER_API);
    const user = registerData('TC_DANGKY_049');
    await step('Nhập bộ dữ liệu hợp lệ duy nhất và nhấn ĐĂNG KÝ', () => registerPage.register(user));
    await registerPage.notify.expectText(msg.registerSuccess);
    await registerPage.notify.closeIfPresent();
    await step('VP: chỉ gửi 1 request tạo tài khoản và chỉ có 1 tài khoản đăng nhập được', async () => {
      expect(requests.length).toBe(1);
      await auth.loginSuccessfully(user.account, user.password);
    });
  });

  test(...tc('TC_DANGKY_041'), async ({ registerPage, auth }) => {
    const user = registerData('TC_DANGKY_041');
    await step('Đăng ký tài khoản mới', () => registerPage.register(user));
    await registerPage.notify.expectText(msg.registerSuccess);
    await registerPage.notify.closeIfPresent();
    await step('Đăng nhập bằng tài khoản vừa tạo', () => auth.loginSuccessfully(user.account, user.password));
  });

  test(...tc('TC_DANGKY_030'), async ({ registerPage }) => {
    await step('Nhập đầy đủ dữ liệu hợp lệ', () => registerPage.fillForm(registerData('TC_DANGKY_030')));
    await step('Nhấn Enter trong form', () => registerPage.submitByEnter());
    await step('VP: submit tương đương nhấn ĐĂNG KÝ', () => registerPage.notify.expectText(msg.registerSuccess));
  });

  const rejectCases: { id: string; field: string; text?: string | string[] }[] = [
    { id: 'TC_DANGKY_002', field: 'account', text: msg.required },
    { id: 'TC_DANGKY_003', field: 'password', text: msg.required },
    { id: 'TC_DANGKY_004', field: 'confirmPassword', text: [msg.required, msg.passwordMismatch] },
    { id: 'TC_DANGKY_005', field: 'fullName', text: msg.required },
    { id: 'TC_DANGKY_006', field: 'email', text: msg.required },
    { id: 'TC_DANGKY_008', field: 'confirmPassword', text: msg.passwordMismatch },
    { id: 'TC_DANGKY_016', field: 'email' },
    { id: 'TC_DANGKY_017', field: 'email' },
    { id: 'TC_DANGKY_018', field: 'email' },
    { id: 'TC_DANGKY_055', field: 'email' },
    { id: 'TC_DANGKY_056', field: 'email' },
    { id: 'TC_DANGKY_058', field: 'email' },
    { id: 'TC_DANGKY_061', field: 'email' },
    { id: 'TC_DANGKY_023', field: 'account' },
    { id: 'TC_DANGKY_024', field: 'password', text: msg.passwordMin },
    { id: 'TC_DANGKY_051', field: 'password', text: msg.passwordMin },
    { id: 'TC_DANGKY_046', field: 'fullName', text: 'không chứa số' },
  ];

  async function expectAccountNotCreated(auth: { expectLoginFails(a: string, p: string): Promise<void> }, user: UserData): Promise<void> {
    if (user.account.trim() !== '' && user.password.trim() !== '') await auth.expectLoginFails(user.account, user.password);
  }

  for (const c of rejectCases) {
    test(...tc(c.id), async ({ registerPage, auth, page }) => {
      const user = registerData(c.id);
      const field = registerPage.requiredFields[c.field];
      await step('Nhập dữ liệu theo Test Data và nhấn ĐĂNG KÝ', () => registerPage.register(user));
      const outcome = await registerPage.waitForOutcome();
      await evidence(page, `Kết quả sau khi submit (${c.id})`);
      await step('VP1: không báo đăng ký thành công', async () => {
        expect(includesText(outcome.notices, msg.registerSuccess), `Notices: ${JSON.stringify(outcome.notices)}`).toBe(false);
      });
      await step(`VP2: hiển thị validation${c.text ? ` "${[c.text].flat().join(' / ')}"` : ''} tại trường ${c.field}`, async () => {
        if (c.text) {
          const inField = await registerPage.fieldError(field).allInnerTexts();
          const wanted = Array.isArray(c.text) ? c.text : [c.text];
          const shown = wanted.some((w) => includesText(inField, w) || includesText(outcome.notices, w));
          if (!shown) await registerPage.expectFieldError(field, c.text);
        } else {
          expect(outcome.fieldErrors.length + outcome.notices.length, 'Phải có thông báo lỗi').toBeGreaterThan(0);
        }
      });
      await step('VP3: tài khoản không được tạo', () => expectAccountNotCreated(auth, user));
    });
  }

  test(...tc('TC_DANGKY_007'), async ({ registerPage }) => {
    await step('Không nhập dữ liệu, nhấn ĐĂNG KÝ', () => registerPage.submit());
    await step('VP: cả 5 trường bắt buộc đều có validation', async () => {
      for (const field of Object.values(registerPage.requiredFields)) {
        await registerPage.expectFieldError(field, msg.required);
      }
      await registerPage.notify.expectNoText(msg.registerSuccess);
    });
  });

  test(...tc('TC_DANGKY_043'), async ({ registerPage, auth, page }) => {
    const user = registerData('TC_DANGKY_043');
    await step('Nhập khoảng trắng vào tất cả các trường, chọn ĐĂNG KÝ', () => registerPage.register(user));
    const outcome = await registerPage.waitForOutcome();
    await evidence(page, 'Kết quả submit với toàn dấu cách');
    await step('VP: không cho đăng ký + yêu cầu nhập dữ liệu', async () => {
      expect(includesText(outcome.notices, msg.registerSuccess), 'Hệ thống không được cho đăng ký bằng dấu cách').toBe(false);
      expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
    });
    await expectAccountNotCreated(auth, user);
  });

  test(...tc('TC_DANGKY_027'), async ({ registerPage }) => {
    const user = registerData('TC_DANGKY_027');
    await step('Nhập một hoặc nhiều dữ liệu không hợp lệ, nhấn ĐĂNG KÝ', () => registerPage.register(user));
    await step('VP: không tạo tài khoản, validation hiện đúng trường lỗi', async () => {
      await registerPage.expectFieldError(registerPage.account, msg.required);
      await registerPage.expectFieldError(registerPage.password, msg.passwordMin);
      await registerPage.expectFieldError(registerPage.confirmPassword);
      await registerPage.notify.expectNoText(msg.registerSuccess);
    });
  });

  test(...tc('TC_DANGKY_029'), async ({ registerPage }) => {
    const user = registerData('TC_DANGKY_029');
    await step('Nhập tất cả trường, cố tình sai Nhập lại mật khẩu, nhấn ĐĂNG KÝ', () => registerPage.register(user));
    await step('VP: dữ liệu hợp lệ vẫn được giữ lại; chỉ trường lỗi báo lỗi', async () => {
      await registerPage.expectFieldError(registerPage.confirmPassword, msg.passwordMismatch);
      const values = await registerPage.values();
      expect(values.account).toBe(user.account);
      expect(values.fullName).toBe(user.fullName);
      expect(values.email).toBe(user.email);
      await registerPage.expectNoFieldError(registerPage.account);
      await registerPage.expectNoFieldError(registerPage.email);
    });
  });

  test(...tc('TC_DANGKY_028'), async ({ registerPage }) => {
    const user = registerData('TC_DANGKY_028');
    await step('Nhập dữ liệu không hợp lệ, nhấn ĐĂNG KÝ', () => registerPage.register(user));
    await step('VP: thông báo lỗi rõ ràng, không che khuất thành phần quan trọng', async () => {
      await registerPage.expectFieldError(registerPage.account);
      await expect(registerPage.fieldError(registerPage.account).first()).toBeVisible();
      expect(await registerPage.isUnobstructed(registerPage.account)).toBe(true);
      expect(await registerPage.isUnobstructed(registerPage.submitButton)).toBe(true);
    });
  });

  const limitCases: { id: string; field: 'account' | 'password' | 'fullName'; length: number }[] = [
    { id: 'TC_DANGKY_021', field: 'account', length: 300 },
    { id: 'TC_DANGKY_022', field: 'password', length: 300 },
    { id: 'TC_DANGKY_060', field: 'fullName', length: 300 },
  ];
  for (const c of limitCases) {
    test(...tc(c.id), async ({ registerPage, auth }) => {
      const user = registerData(c.id);
      if (c.field === 'password') user.confirmPassword = user.password;
      await step(`Nhập ${c.field} dài ${c.length} ký tự`, () => registerPage.fillForm(user));
      const actual = (await registerPage.values())[c.field];
      if (actual.length < user[c.field].length) return;
      await registerPage.submit();
      const outcome = await registerPage.waitForOutcome();
      await step('VP: bị từ chối bằng validation, không tạo tài khoản, không vỡ layout', async () => {
        expect(includesText(outcome.notices, msg.registerSuccess), 'Giá trị vượt giới hạn không được chấp nhận').toBe(false);
        expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
        expect(await registerPage.hasHorizontalOverflow()).toBe(false);
      });
      await expectAccountNotCreated(auth, user);
    });
  }

  for (const id of ['TC_DANGKY_062', 'TC_DANGKY_063']) {
    test(...tc(id), async ({ registerPage, auth, home }) => {
      const user = registerData(id);
      await step(`Đăng ký với Tài khoản "${user.account}"`, () => registerPage.register(user));
      const outcome = await registerPage.waitForOutcome();
      if (includesText(outcome.notices, msg.registerSuccess)) {
        await step('VP: nếu hệ thống cho phép thì đăng nhập lại bằng đúng tài khoản đó', async () => {
          await registerPage.notify.closeIfPresent();
          await home.open();
          await auth.loginSuccessfully(user.account, user.password);
        });
      } else {
        expect(outcome.fieldErrors.length + outcome.notices.length, 'Phải có validation khi từ chối').toBeGreaterThan(0);
      }
    });
  }

  test(...tc('TC_DANGKY_038'), async ({ registerPage, auth, home, page }) => {
    const serverErrors = trackServerErrors(page);
    const user = registerData('TC_DANGKY_038');
    await step('Nhập Tài khoản có khoảng trắng đầu/cuối, nhấn ĐĂNG KÝ', () => registerPage.register(user));
    const outcome = await registerPage.waitForOutcome();
    expect(await serverErrors.errors(), 'Không được có lỗi 5xx').toEqual([]);
    if (includesText(outcome.notices, msg.registerSuccess)) {
      await step('VP: nếu cho phép, đăng nhập được bằng tài khoản đã trim hoặc đúng chuỗi đã nhập', async () => {
        await registerPage.notify.closeIfPresent();
        await home.open();
        const trimmed = await auth.login(user.account.trim(), user.password);
        if (!includesText(trimmed.notices, msg.loginSuccess)) {
          await home.open();
          const exact = await auth.login(user.account, user.password);
          expect(includesText(exact.notices, msg.loginSuccess), 'Tài khoản vừa tạo không đăng nhập được').toBe(true);
        }
      });
    } else {
      expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
    }
  });

  test(...tc('TC_DANGKY_059'), async ({ registerPage, auth, page }) => {
    const serverErrors = trackServerErrors(page);
    const data = caseData('register', 'TC_DANGKY_059');
    for (const fullName of [data.fullName, data.fullNameEmoji]) {
      await auth.openRegister();
      await step(`Đăng ký với Họ tên "${fullName}"`, () => registerPage.register({ ...registerData('TC_DANGKY_059'), fullName }));
      const outcome = await registerPage.waitForOutcome();
      await step('VP: xử lý theo rule (từ chối hoặc lưu an toàn); không lỗi hệ thống, không vỡ layout', async () => {
        expect(outcome.fieldErrors.length + outcome.notices.length).toBeGreaterThan(0);
        expect(await serverErrors.errors()).toEqual([]);
        expect(await registerPage.hasHorizontalOverflow()).toBe(false);
      });
      await registerPage.notify.closeIfPresent();
    }
  });

  test(...tc('TC_DANGKY_019'), async ({ registerPage, auth }) => {
    const existing = await step('Pre-condition: tạo tài khoản A', () => auth.registerUser());
    await auth.openRegister();
    await step('Đăng ký lại với Tài khoản A (email mới)', () => registerPage.register({ ...registerData('TC_DANGKY_019'), account: existing.account }));
    await step(`VP: hiển thị "${msg.accountExists}"`, () => registerPage.notify.expectText(msg.accountExists));
    await registerPage.notify.expectNoText(msg.registerSuccess);
  });

  test(...tc('TC_DANGKY_020'), async ({ registerPage, auth }) => {
    const existing = await step('Pre-condition: tạo tài khoản A', () => auth.registerUser());
    await auth.openRegister();
    await step('Đăng ký tài khoản mới với Email của A', () => registerPage.register({ ...registerData('TC_DANGKY_020'), email: existing.email }));
    await step(`VP: hiển thị "${msg.emailExists}"`, () => registerPage.notify.expectText(msg.emailExists));
    await registerPage.notify.expectNoText(msg.registerSuccess);
  });

  test(...tc('TC_DANGKY_053'), async ({ registerPage, auth }) => {
    const existing = await step('Pre-condition: tạo tài khoản "auto..." (chữ thường)', () => auth.registerUser(registerData('TC_DANGKY_053')));
    await auth.openRegister();
    await step('Đăng ký với cùng Tài khoản nhưng viết HOA', () => registerPage.register({ ...registerData(), account: existing.account.toUpperCase() }));
    await step(`VP: từ chối, hiển thị "${msg.accountExists}"`, () => registerPage.notify.expectText(msg.accountExists));
  });

  test(...tc('TC_DANGKY_054'), async ({ registerPage, auth }) => {
    const existing = await step('Pre-condition: tạo tài khoản với Email chữ thường', () => auth.registerUser(registerData('TC_DANGKY_054')));
    await auth.openRegister();
    await step('Đăng ký tài khoản mới với Email viết HOA', () => registerPage.register({ ...registerData(), email: existing.email.toUpperCase() }));
    await step(`VP: từ chối, hiển thị "${msg.emailExists}"`, () => registerPage.notify.expectText(msg.emailExists));
  });

  test(...tc('TC_DANGKY_009'), async ({ registerPage }) => {
    await registerPage.password.fill(newUser().password);
    expect(await registerPage.typeOf(registerPage.password)).toBe('password');
  });

  test(...tc('TC_DANGKY_012'), async ({ registerPage }) => {
    await registerPage.confirmPassword.fill(newUser().password);
    expect(await registerPage.typeOf(registerPage.confirmPassword)).toBe('password');
  });

  test(...tc('TC_DANGKY_010'), async ({ registerPage }) => {
    await registerPage.password.fill('123456');
    await registerPage.confirmPassword.fill('123456');
    await step('Nhấn icon mắt tại trường Mật khẩu', () => registerPage.togglePasswordEye());
    await step('VP: chỉ Mật khẩu hiển thị rõ, Nhập lại mật khẩu vẫn bị che', async () => {
      await expect(registerPage.password).toHaveAttribute('type', 'text');
      await expect(registerPage.confirmPassword).toHaveAttribute('type', 'password');
    });
  });

  test(...tc('TC_DANGKY_011'), async ({ registerPage }) => {
    await registerPage.password.fill('123456');
    await registerPage.confirmPassword.fill('123456');
    await registerPage.togglePasswordEye();
    await step('Nhấn lại icon mắt', () => registerPage.togglePasswordEye());
    await expect(registerPage.password).toHaveAttribute('type', 'password');
    await expect(registerPage.confirmPassword).toHaveAttribute('type', 'password');
  });

  test(...tc('TC_DANGKY_013'), async ({ registerPage }) => {
    await registerPage.password.fill('123456');
    await registerPage.confirmPassword.fill('123456');
    await step('Nhấn icon mắt tại trường Nhập lại mật khẩu', () => registerPage.toggleConfirmPasswordEye());
    await expect(registerPage.confirmPassword).toHaveAttribute('type', 'text');
    await expect(registerPage.password).toHaveAttribute('type', 'password');
  });

  test(...tc('TC_DANGKY_014'), async ({ registerPage }) => {
    await registerPage.password.fill('123456');
    await registerPage.confirmPassword.fill('123456');
    await registerPage.toggleConfirmPasswordEye();
    await step('Nhấn lại icon mắt', () => registerPage.toggleConfirmPasswordEye());
    await expect(registerPage.confirmPassword).toHaveAttribute('type', 'password');
    await expect(registerPage.password).toHaveAttribute('type', 'password');
  });

  test(...tc('TC_DANGKY_026'), async ({ registerPage }) => {
    const visited = await step('Focus Tài khoản rồi nhấn Tab liên tục', () => registerPage.tabOrder(registerPage.tabOrderControls()));
    expect(visited).toEqual(['account', 'password', 'confirmPassword', 'fullName', 'email', 'submit']);
  });

  test(...tc('TC_DANGKY_048'), async ({ registerPage }) => {
    for (const [name, field] of Object.entries(registerPage.requiredFields)) {
      await expect(registerPage.fieldLabel(field), `Label của ${name} phải có dấu *`).toContainText('*');
    }
  });

  test(...tc('TC_DANGKY_036'), async ({ registerPage, page }) => {
    const sizes = [{ width: 1366, height: 768 }, { width: 768, height: 1024 }, { width: 375, height: 667 }];
    for (const size of sizes) {
      await step(`Viewport ${size.width}x${size.height}`, async () => {
        await page.setViewportSize(size);
        for (const field of Object.values(registerPage.requiredFields)) await expect(field).toBeVisible();
        await expect(registerPage.submitButton).toBeVisible();
        expect(await registerPage.hasHorizontalOverflow(), 'Không tràn ngang').toBe(false);
      });
    }
    await evidence(page, 'Responsive mobile 375px');
  });

  test(...tc('TC_DANGKY_037'), async ({ registerPage, loginPage }) => {
    await step('Nhấn "Bạn đã có tài khoản? Đăng nhập"', () => registerPage.goToLogin());
    await loginPage.expectFormVisible();
  });

  
  test(...tc('TC_DANGKY_064'), async ({ registerPage, auth, home }) => {
    await registerPage.fillForm(registerData('TC_DANGKY_064'));
    await step('Rời màn hình Đăng ký (về trang chủ) rồi mở lại Đăng ký', async () => {
      await home.open();
      await auth.openRegister();
    });
    await step('VP: form rỗng, không còn lỗi cũ, mật khẩu cũ không bị giữ lại', async () => {
      const values = await registerPage.values();
      expect(Object.values(values).every((v) => v === '')).toBe(true);
      expect(await registerPage.visibleFieldErrors()).toEqual([]);
    });
  });

  test(...tc('TC_DANGKY_033'), async ({ registerPage, page }) => {
    const dialogs = trackDialogs(page);
    const data = caseData('register', 'TC_DANGKY_033');
    await step('Nhập payload XSS vào Tài khoản và Họ tên', () =>
      registerPage.register({ ...registerData('TC_DANGKY_033'), account: data.xssAccount }));
    await registerPage.waitForOutcome();
    await evidence(page, 'Sau khi gửi payload XSS');
    await step('VP: script không được thực thi', async () => {
      await page.reload();
      expect(dialogs, 'alert() đã bị kích hoạt => XSS').toEqual([]);
    });
  });

  test(...tc('TC_DANGKY_034'), async ({ registerPage, page }) => {
    const serverErrors = trackServerErrors(page);
    const dialogs = trackDialogs(page);
    await step("Nhập payload SQL Injection vào Tài khoản", () => registerPage.register(registerData('TC_DANGKY_034')));
    const outcome = await registerPage.waitForOutcome();
    await step('VP: không có lỗi SQL/5xx, không lộ thông tin hệ thống', async () => {
      const text = norm([...outcome.notices, ...outcome.fieldErrors, await registerPage.bodyText()].join(' '));
      for (const keyword of TECHNICAL_ERRORS) expect(text, `Lộ lỗi kỹ thuật: ${keyword}`).not.toContain(keyword);
      expect(await serverErrors.errors()).toEqual([]);
      expect(dialogs).toEqual([]);
    });
  });

  test(...tc('TC_DANGKY_039'), async ({ registerPage }) => {
    const user = registerData('TC_DANGKY_039');
    await registerPage.account.fill(user.account);
    await registerPage.fullName.fill(user.fullName);
    await registerPage.email.fill(user.email);
    await step('Paste mật khẩu vào Mật khẩu và Nhập lại mật khẩu', async () => {
      await registerPage.pasteInto(registerPage.password, user.password);
      await registerPage.pasteInto(registerPage.confirmPassword, user.password);
    });
    await step('VP: giá trị dán không bị thay đổi, đăng ký thành công', async () => {
      await expect(registerPage.password).toHaveValue(user.password);
      await expect(registerPage.confirmPassword).toHaveValue(user.password);
      await registerPage.submit();
      await registerPage.notify.expectText(msg.registerSuccess);
    });
  });

  test(...tc('TC_DANGKY_040'), async ({ registerPage }) => {
    const user = registerData('TC_DANGKY_040');
    await step('Nhập mật khẩu, gây validation lỗi', () => registerPage.register(user));
    const outcome = await registerPage.waitForOutcome();
    await step('VP: mật khẩu không xuất hiện trong thông báo/nội dung trang', async () => {
      const visible = [...outcome.notices, ...outcome.fieldErrors, await registerPage.bodyText()].join('\n');
      expect(visible).not.toContain(user.password);
    });
  });

  test(...tc('TC_DANGKY_031'), async ({ registerPage, page }) => {
    const requests = trackRequests(page, REGISTER_API);
    await registerPage.fillForm(registerData('TC_DANGKY_031'));
    await step('Nhấn ĐĂNG KÝ liên tục 5 lần', () => registerPage.submitRepeatedly(5));
    await registerPage.notify.expectText(msg.registerSuccess);
    await step('VP: chỉ xử lý một lần đăng ký', async () => {
      expect(requests.length, `Số request đăng ký: ${requests.length}`).toBeLessThanOrEqual(1);
    });
  });

  test(...tc('TC_DANGKY_032'), async ({ registerPage, context }) => {
    await registerPage.fillForm(registerData('TC_DANGKY_032'));
    await step('Ngắt mạng rồi nhấn ĐĂNG KÝ', async () => {
      await context.setOffline(true);
      await registerPage.submit();
    });
    try {
      const outcome = await registerPage.waitForOutcome();
      await step('VP: có lỗi kết nối, không hiển thị đăng ký thành công giả', async () => {
        expect(includesText(outcome.notices, msg.registerSuccess)).toBe(false);
        expect(outcome.fieldErrors.length + outcome.notices.length, 'Phải có thông báo lỗi kết nối').toBeGreaterThan(0);
      });
    } finally {
      await context.setOffline(false);
    }
  });

  test(...tc('TC_DANGKY_065'), async ({ registerPage, page }) => {
    const requests = trackRequests(page, REGISTER_API);
    await registerPage.register(registerData('TC_DANGKY_065'));
    await registerPage.notify.expectText(msg.registerSuccess);
    await registerPage.notify.closeIfPresent();
    const before = requests.length;
    await step('Nhấn Back rồi F5', async () => {
      await page.goBack().catch(() => null);
      await page.reload();
    });
    await step('VP: không gửi lại yêu cầu đăng ký, không báo lỗi bất thường', async () => {
      expect(requests.length).toBe(before);
      await registerPage.notify.expectNoText(msg.accountExists);
    });
  });

  test(...tc('TC_DANGKY_066'), async ({ registerPage, page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Giả lập Slow 3G dùng Chrome DevTools Protocol (chỉ Chromium)');
    const requests = trackRequests(page, REGISTER_API);
    await registerPage.fillForm(registerData('TC_DANGKY_066'));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
    try {
      await step('Nhấn ĐĂNG KÝ rồi nhấn thêm trong lúc chờ phản hồi', async () => {
        await registerPage.submitButton.click();
        await registerPage.submitButton.evaluate((el) => (el as HTMLElement).click());
      });
      await step('VP: chỉ tạo 1 tài khoản; thông báo kết quả đúng khi phản hồi về', async () => {
        await registerPage.notify.expectText(msg.registerSuccess, 45_000);
        expect(requests.length).toBeLessThanOrEqual(1);
      });
    } finally {
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    }
  });
});
