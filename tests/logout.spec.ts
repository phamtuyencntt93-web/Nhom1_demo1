import { AuthActions } from '../src/actions/auth.actions';
import { env } from '../config/env';
import { installNotificationRecorder } from '../src/components/notification.component';
import { evidence, expect, step, test } from '../src/fixtures/base.test';
import { HomePage } from '../src/pages/home.page';
import { LoginPage } from '../src/pages/login.page';
import { RegisterPage } from '../src/pages/register.page';
import { trackServerErrors } from '../src/utils/network';
import { msg, newUser, tc } from '../src/utils/test-data';
import { norm, TECHNICAL_ERRORS } from '../src/utils/text';

test.describe('DangXuat', () => {
  test.beforeEach(async ({ auth }) => {
    await auth.loginAsValidUser();
  });

  test(...tc('TC_DANGXUAT_001', '@smoke'), async ({ home, notify }) => {
    await step('Click Đăng xuất trên header', () => home.nav.clickLogout());
    await step(`VP1: popup xác nhận "${msg.logoutConfirm}"`, () => notify.expectText(msg.logoutConfirm));
    await step('Click Đồng ý', () => notify.confirm());
    await step('VP2-3: đã đăng xuất, session/token bị xóa', async () => {
      await home.nav.expectLoggedOut();
      expect(await home.hasAuthData(), 'Auth data phải bị xóa').toBe(false);
    });
  });

  test(...tc('TC_DANGXUAT_002'), async ({ auth, notify }) => {
    await step('Click Đăng xuất', () => auth.openLogoutDialog());
    await expect(notify.popup).toBeVisible();
    await expect(notify.confirmButton).toBeVisible();
    await expect(notify.cancelButton).toBeVisible();
  });

  test(...tc('TC_DANGXUAT_003'), async ({ auth, notify }) => {
    await auth.openLogoutDialog();
    await expect.poll(async () => norm(await notify.popup.innerText())).toContain(norm(msg.logoutConfirm));
  });

  test(...tc('TC_DANGXUAT_004'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await step('Kiểm tra nút Đồng ý', async () => {
      await expect(notify.confirmButton).toBeVisible();
      await expect(notify.confirmButton).toBeEnabled();
      await expect(notify.confirmButton).toHaveText(/đồng ý/i);
    });
    await step('Click Đồng ý', () => notify.confirm());
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_005'), async ({ auth, notify }) => {
    await auth.openLogoutDialog();
    await expect(notify.cancelButton).toBeVisible();
    await expect(notify.cancelButton).toBeEnabled();
    await expect(notify.cancelButton).toHaveText(/hủy/i);
  });

  test(...tc('TC_DANGXUAT_006'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await step('Click Hủy', () => notify.cancel());
    await step('VP: popup đóng, người dùng vẫn đăng nhập và dùng được hệ thống', async () => {
      await expect(notify.popup).toBeHidden();
      await home.nav.expectLoggedIn();
    });
  });

  test(...tc('TC_DANGXUAT_007'), async ({ auth, notify }) => {
    await auth.openLogoutDialog();
    await notify.cancel();
    await expect(notify.popup).toBeHidden();
    await expect(notify.container).toBeHidden();
  });

  test(...tc('TC_DANGXUAT_008'), async ({ auth, notify, home, page }) => {
    await auth.openLogoutDialog();
    await notify.cancel();
    await step('Refresh để kiểm tra session', () => page.reload());
    await home.nav.expectLoggedIn();
    expect(await home.hasAuthData()).toBe(true);
  });

  test(...tc('TC_DANGXUAT_009'), async ({ auth, home }) => {
    await auth.logout();
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_010'), async ({ auth, home, page }) => {
    await auth.logout();
    await step('VP: token/session không còn hiệu lực', async () => {
      expect(await home.hasAuthData()).toBe(false);
      await page.reload();
      await home.nav.expectLoggedOut();
    });
  });

  test(...tc('TC_DANGXUAT_011'), async ({ auth, home, page }) => {
    await auth.logout();
    await step('Nhấn Back của trình duyệt', () => page.goBack().catch(() => null));
    await step('VP: không truy cập trái phép dữ liệu phiên cũ', async () => {
      await home.nav.expectLoggedOut();
      expect(await home.hasAuthData()).toBe(false);
    });
  });

  test(...tc('TC_DANGXUAT_012'), async ({ auth, home, page }) => {
    await auth.logout();
    await step('Nhấn F5/Refresh', () => page.reload());
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_013'), async ({ auth, home }) => {
    const name = await home.nav.userName();
    await auth.logout();
    await step('VP: thông tin người dùng không còn hiển thị', async () => {
      await expect(home.nav.logoutButton).toBeHidden();
      if (name) await expect(home.nav.header).not.toContainText(name);
    });
  });

  test(...tc('TC_DANGXUAT_014'), async ({ auth, home }) => {
    await auth.logout();
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_015'), async ({ auth, home, page }) => {
    await step('Chuyển sang chức năng khác (Cài đặt tài khoản)', () => page.goto('/account', { waitUntil: 'domcontentloaded' }));
    await home.nav.expectLoggedIn();
    await step('Đăng xuất từ chức năng này', () => auth.logout());
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_030'), async ({ auth, notify }) => {
    await auth.openLogoutDialog();
    await notify.clearRecorded();
    await step('Click Đồng ý', () => notify.confirm());
    await step(`VP: thông báo "${msg.logoutDone}" đúng nội dung`, () => notify.expectText(msg.logoutDone));
  });

  test(...tc('TC_DANGXUAT_031'), async ({ home }) => {
    await expect(home.nav.logoutButton).toBeVisible();
    await expect(home.nav.logoutButton).toHaveText(/đăng xuất/i);
    await expect(home.nav.logoutButton).toBeEnabled();
    expect(await home.isUnobstructed(home.nav.logoutButton)).toBe(true);
  });

  test(...tc('TC_DANGXUAT_032'), async ({ auth, home }) => {
    const name = await home.nav.userName();
    await auth.logout();
    await expect(home.nav.logoutButton).toBeHidden();
    if (name) await expect(home.nav.header).not.toContainText(name);
  });

  test(...tc('TC_DANGXUAT_016'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await step('Click Hủy nhiều lần liên tục', () => notify.cancelButton.evaluate((el) => { for (let i = 0; i < 5; i++) (el as HTMLElement).click(); }));
    await expect(notify.popup).toBeHidden();
    await home.nav.expectLoggedIn();
  });

  test(...tc('TC_DANGXUAT_017'), async ({ auth, notify, home, page }) => {
    const serverErrors = trackServerErrors(page);
    await auth.openLogoutDialog();
    await step('Click Đồng ý nhiều lần liên tục', () => notify.confirmButton.evaluate((el) => { for (let i = 0; i < 5; i++) (el as HTMLElement).click(); }));
    await home.nav.expectLoggedOut();
    expect(await serverErrors.errors()).toEqual([]);
  });

  test(...tc('TC_DANGXUAT_018'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await step('Click bên ngoài popup', () => notify.clickOutside());
    await step('VP: đóng hoặc giữ popup; không tự động đăng xuất', async () => {
      expect(await home.hasAuthData(), 'Không được tự đăng xuất').toBe(true);
    });
  });

  test(...tc('TC_DANGXUAT_019'), async ({ auth, page, home }) => {
    await auth.openLogoutDialog();
    await step('Nhấn ESC', () => page.keyboard.press('Escape'));
    expect(await home.hasAuthData(), 'Không được tự đăng xuất').toBe(true);
  });

  test(...tc('TC_DANGXUAT_020'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    const visited = await step('Nhấn Tab và kiểm tra focus từng control', () =>
      home.tabOrder({ confirm: notify.confirmButton, cancel: notify.cancelButton }));
    expect(visited, 'Focus đi qua đủ các nút theo thứ tự').toEqual(['confirm', 'cancel']);
  });

  test(...tc('TC_DANGXUAT_021'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await step('Focus nút Đồng ý rồi nhấn Enter', async () => {
      await notify.confirmButton.focus();
      await notify.confirmButton.press('Enter');
    });
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_022'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await expect(notify.icon).toBeVisible();
    await expect.poll(() => home.isUnobstructed(notify.icon)).toBe(true);
    const box = await notify.icon.boundingBox();
    expect(box && Math.abs(box.width - box.height) <= 2, 'Icon không méo').toBe(true);
  });

  for (const [id, project] of [['TC_DANGXUAT_023', 'chromium'], ['TC_DANGXUAT_024', 'msedge'], ['TC_DANGXUAT_025', 'firefox']] as const) {
    test(...tc(id), async ({ auth, notify, home, page }, testInfo) => {
      testInfo.annotations.push({ type: 'browser', description: `Chạy trên project ${testInfo.project.name}; chạy lại bằng --project=${project} để kiểm tra ${project}` });
      await auth.openLogoutDialog();
      await step('VP: popup đúng bố cục, nút hiển thị và thao tác được', async () => {
        await expect(notify.popup).toBeVisible();
        await expect(notify.confirmButton).toBeVisible();
        await expect(notify.cancelButton).toBeVisible();
        await expect.poll(() => home.isUnobstructed(notify.popup), { message: 'Popup không bị che' }).toBe(true);
        expect(await home.hasHorizontalOverflow()).toBe(false);
      });
      await evidence(page, `Popup đăng xuất trên ${project}`);
      await notify.confirm();
      await home.nav.expectLoggedOut();
    });
  }

  test(...tc('TC_DANGXUAT_033'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await expect.poll(() => home.isUnobstructed(notify.popup), { message: 'Popup không bị che' }).toBe(true);
    await expect.poll(() => home.isUnobstructed(notify.icon)).toBe(true);
    await expect.poll(() => home.isUnobstructed(notify.confirmButton)).toBe(true);
    await expect.poll(() => home.isUnobstructed(notify.cancelButton)).toBe(true);
  });

  test(...tc('TC_DANGXUAT_034'), async ({ auth, notify, home }) => {
    await auth.openLogoutDialog();
    await step('Hủy → đóng popup và giữ session', async () => {
      await notify.cancel();
      await expect(notify.popup).toBeHidden();
      await home.nav.expectLoggedIn();
    });
    await auth.openLogoutDialog();
    await step('Đồng ý → đăng xuất', async () => {
      await notify.confirm();
      await home.nav.expectLoggedOut();
    });
  });

  for (const [id, name, button] of [['TC_DANGXUAT_035', 'Đồng ý', 'confirmButton'], ['TC_DANGXUAT_036', 'Hủy', 'cancelButton']] as const) {
    test(...tc(id), async ({ auth, notify }) => {
      await auth.openLogoutDialog();
      const target = notify[button];
      const before = await notify.hoverStyle(target);
      await step(`Hover nút ${name}`, () => target.hover());
      await step('VP: có phản hồi hover (đổi style hoặc con trỏ pointer)', async () => {
        await expect.poll(() => notify.hoverStyle(target), { message: `Hover ${name}` }).not.toBe(before);
      });
    });
  }

  test(...tc('TC_DANGXUAT_027'), async ({ auth, notify, home, context }) => {
    await auth.openLogoutDialog();
    await step('Ngắt mạng rồi chọn Đồng ý', async () => {
      await context.setOffline(true);
      await notify.confirm();
    });
    try {
      await step('VP: không treo; trạng thái phiên nhất quán', async () => {
        await expect(home.nav.header).toBeVisible();
        const loggedIn = await home.nav.isLoggedIn();
        const hasAuth = await home.hasAuthData();
        expect(loggedIn, 'UI và dữ liệu phiên phải nhất quán').toBe(hasAuth);
      });
    } finally {
      await context.setOffline(false);
    }
  });

  test(...tc('TC_DANGXUAT_028'), async ({ auth, context, home, page }) => {
    const tab2 = await context.newPage();
    const home2 = new HomePage(tab2);
    await home2.open();
    await home2.nav.expectLoggedIn();
    await step('Tab 1: Đăng xuất → Đồng ý', async () => {
      await page.bringToFront();
      await auth.logout();
    });
    await step('Tab 2: reload và thực hiện thao tác yêu cầu xác thực', async () => {
      await tab2.reload();
      await home2.nav.expectLoggedOut();
      expect(await home2.hasAuthData()).toBe(false);
    });
    await home.nav.expectLoggedOut();
  });

  test(...tc('TC_DANGXUAT_029'), async ({ auth, page, notify }) => {
    await auth.logout();
    await step(`Truy cập lại chức năng đặt vé (${env.protectedPath}) khi chưa đăng nhập`, () =>
      page.goto(env.protectedPath, { waitUntil: 'domcontentloaded' }));
    await step('Thử thực hiện nghiệp vụ: nhấn ĐẶT VÉ', async () => {
      await page.getByRole('button', { name: /đặt vé/i }).first().click();
    });
    await step('VP: hệ thống yêu cầu đăng nhập, không cho thực hiện nghiệp vụ', () => notify.expectText(msg.notLoggedIn));
  });

  test(...tc('TC_DANGXUAT_037'), async ({ auth, browser, baseURL, home }) => {
    const second = await browser.newContext({ baseURL: baseURL ?? env.baseUrl, viewport: { width: 1366, height: 768 } });
    try {
      const page2 = await second.newPage();
      await installNotificationRecorder(page2);
      const home2 = new HomePage(page2);
      const auth2 = new AuthActions(home2, new LoginPage(page2), new RegisterPage(page2));
      await home2.open();
      const userB = await step('Pre-condition: tài khoản B tạo mới & đăng nhập ở phiên thứ 2', async () => {
        const created = await auth2.registerUser(newUser());
        await auth2.loginSuccessfully(created.account, created.password);
        return created;
      });
      await step('Tài khoản A (phiên 1) đăng xuất', () => auth.logout());
      await step('VP: A bị hủy session; B vẫn đăng nhập bình thường', async () => {
        await home.nav.expectLoggedOut();
        await page2.reload();
        await home2.nav.expectLoggedIn();
        expect(userB.account).toBeTruthy();
      });
    } finally {
      await second.close();
    }
  });

  test(...tc('TC_DANGXUAT_038'), async ({ home, page, notify }) => {
    await step('Xóa token trong Storage rồi chọn Đăng xuất', async () => {
      await home.clearAuthData();
      if (await home.nav.logoutButton.isVisible()) {
        await home.nav.clickLogout();
        if (await notify.confirmButton.isVisible()) await notify.confirm();
      }
    });
    await step('VP: về trạng thái chưa đăng nhập, không trang trắng, không lỗi kỹ thuật', async () => {
      await page.reload();
      await home.nav.expectLoggedOut();
      const text = norm(await home.bodyText());
      expect(text.length).toBeGreaterThan(0);
      for (const keyword of TECHNICAL_ERRORS) expect(text).not.toContain(keyword);
    });
  });

  for (const id of ['TC_DANGXUAT_026', 'TC_DANGXUAT_039'] as const) {
    test(...tc(id), async ({ auth, page, notify, home }) => {
      await step('Thu nhỏ viewport về mobile 375x667', () => page.setViewportSize({ width: 375, height: 667 }));
      await step('VP: nút Đăng xuất truy cập được (mở menu ☰ trên mobile)', async () => {
        await home.nav.revealMenu(home.nav.logoutButton);
        await expect(home.nav.logoutButton).toBeVisible();
      });
      await auth.openLogoutDialog();
      await step('VP: popup không tràn/che khuất; nút Đồng ý/Hủy thao tác được', async () => {
        await expect(notify.confirmButton).toBeVisible();
        await expect(notify.cancelButton).toBeVisible();
        await expect.poll(() => home.isUnobstructed(notify.popup), { message: 'Popup không bị che' }).toBe(true);
        expect(await home.hasHorizontalOverflow()).toBe(false);
      });
      await evidence(page, `Popup đăng xuất trên mobile (${id})`);
      if (id === 'TC_DANGXUAT_039') {
        await notify.confirm();
        await home.nav.expectLoggedOut();
      }
    });
  }

  test(...tc('TC_DANGXUAT_040'), async ({ auth, home, notify, purchase, accountPage }) => {
    await step('Pre-condition: đếm vé hiện có', async () => { await accountPage.open(); });
    const ticketsBefore = await accountPage.ticketCount();
    const path = await step('Mở màn hình đặt vé và chọn ghế', async () => {
      const chosen = await purchase.openBest();
      await purchase.clickSeat(await purchase.findFreeSeat(0));
      expect(await purchase.total(), 'Pre-condition: đã chọn ghế').toBeGreaterThan(0);
      return chosen;
    });
    await step('Đăng xuất > Đồng ý ngay tại màn hình đặt vé', async () => {
      await home.nav.clickLogout();
      await notify.expectText(msg.logoutConfirm);
      await notify.confirm();
      await home.nav.expectLoggedOut();
      await notify.closeIfPresent();
    });
    await step('Đăng nhập lại và mở cùng suất chiếu', async () => {
      await auth.loginAsValidUser();
      await purchase.openShowtime(path);
    });
    await step('VP: ghế đã chọn không bị giữ lại, tổng tiền về 0, không tạo vé ngoài ý muốn', async () => {
      expect.soft(await purchase.total(), 'Tổng tiền về 0').toBe(0);
      expect.soft((await purchase.selectedSeatsText()).trim(), '"Chọn" rỗng').toBe('');
      expect.soft((await purchase.seatStates()).filter((s) => s === 'selected').length, 'Không còn ghế ở trạng thái đã chọn').toBe(0);
      await accountPage.open();
      expect.soft(await accountPage.ticketCount(), 'Số vé không đổi').toBe(ticketsBefore);
    });
  });
});
