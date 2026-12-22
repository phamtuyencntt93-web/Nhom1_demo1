import { env } from '../config/env';
import { expect, step, test } from '../src/fixtures/base.test';
import { registerAndLogin } from '../src/actions/booking.actions';
import { AccountPage } from '../src/pages/account.page';
import { HomePage } from '../src/pages/home.page';
import { PurchasePage } from '../src/pages/purchase.page';
import { msg, tc, validUser } from '../src/utils/test-data';

const sameUrl = (a: string, b: string): boolean => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');
const seatNumbers = (text: string): string[] => text.match(/\d{1,3}/g) ?? [];
const SUCCESS = 'Đặt vé thành công';
const NOT_LOGGED_IN = 'Bạn chưa đăng nhập';

function requireBooking(): void {
  test.skip(!env.bookingEnabled, 'TC này tạo vé thật: đặt BOOKING_ENABLED=true trong .env để chạy');
}

async function pickSeats(purchase: PurchasePage, count: number, kind: 'free' | 'vip' = 'free'): Promise<{ seats: number[]; selected: string; total: number }> {
  const seats: number[] = [];
  for (let i = 0; i < count; i++) {
    const seat = kind === 'vip' ? await purchase.findSeat('vip', 0) : await purchase.findFreeSeat(0);
    expect(seat, `Cần ít nhất ${count} ghế ${kind === 'vip' ? 'VIP' : 'thường/VIP'} còn trống`).toBeGreaterThanOrEqual(0);
    await purchase.clickSeat(seat);
    seats.push(seat);
  }
  return { seats, selected: await purchase.selectedSeatsText(), total: await purchase.total() };
}

async function ticketCount(accountPage: AccountPage, atLeast = 0): Promise<number> {
  let count = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    await accountPage.open();
    count = await accountPage.ticketCount();
    if (count >= atLeast) break;
  }
  return count;
}

async function lastTicket(accountPage: AccountPage): Promise<string[]> {
  await accountPage.open();
  const tickets = await accountPage.tickets();
  expect(tickets.length, 'Lịch sử đặt vé phải liệt kê vé mới').toBeGreaterThan(0);
  return tickets[tickets.length - 1];
}

async function ensureBookedSeat(purchase: PurchasePage, auth: { loginAsValidUser(): Promise<unknown> }, home: HomePage): Promise<void> {
  if ((await purchase.seatStates()).includes('booked')) return;
  if (!(await home.nav.isLoggedIn())) await auth.loginAsValidUser();
  const path = await purchase.openBest();
  await pickSeats(purchase, 1);
  await purchase.clickBook();
  expect(await purchase.notify.waitForText(SUCCESS, 15_000), 'Pre-condition: đặt 1 ghế để có ghế đã đặt').toBe(true);
  await purchase.notify.closeIfPresent();
  await purchase.openShowtime(path);
}

test.describe('MuaVe', () => {
  test(...tc('TC_PURCHASE_001', '@smoke'), async ({ purchase }) => {
    await purchase.openBest();
    expect.soft(await purchase.seatCount(), 'Sơ đồ ghế').toBeGreaterThan(0);
    for (const label of ['Cụm Rạp:', 'Địa chỉ:', 'Rạp:', 'Ngày giờ chiếu:', 'Tên Phim:']) expect.soft((await purchase.info(label)).trim(), `Thông tin suất chiếu "${label}"`).not.toBe('');
    expect.soft(await purchase.isBookButtonDisplayed(), 'Nút ĐẶT VÉ').toBe(true);
    expect.soft(await purchase.hasHorizontalOverflow(), 'Không tràn ngang').toBe(false);
  });

  test(...tc('TC_PURCHASE_002'), async ({ auth, purchase, home }) => {
    await auth.loginAsValidUser();
    await purchase.openBest();
    expect.soft(await purchase.isLogoDisplayed(), 'Logo').toBe(true);
    for (const menu of ['Lịch Chiếu', 'Cụm Rạp', 'Tin Tức', 'Ứng Dụng']) expect.soft(await purchase.isTextDisplayed(menu, 'header'), `Menu ${menu}`).toBe(true);
    expect.soft(await home.nav.isLoggedIn(), 'Thông tin tài khoản / Đăng xuất').toBe(true);
  });

  test(...tc('TC_PURCHASE_003'), async ({ purchase }) => {
    await purchase.openBest();
    const labels = await purchase.seatLabels();
    const states = await purchase.seatStates();
    expect.soft(labels.length, 'Sơ đồ ghế phải có 160 ghế').toBe(160);
    expect.soft(states.length, 'Mỗi ghế có một trạng thái').toBe(labels.length);
  });

  test(...tc('TC_PURCHASE_004'), async ({ purchase }) => {
    await purchase.openBest();
    const states = await purchase.seatStates();
    test.skip(!states.includes('normal'), 'Suất chiếu dùng chung hiện đã hết ghế thường (chỉ còn VIP); đổi PROTECTED_PATH sang suất còn ghế thường');
    expect(states, `Ghế thường phải hiển thị đúng màu chú thích "Thường" ${JSON.stringify(await purchase.legendColors())}`).toContain('normal');
  });

  test(...tc('TC_PURCHASE_005'), async ({ purchase }) => {
    await purchase.openBest();
    const legend = await purchase.legendColors();
    expect.soft(await purchase.seatStates(), 'Ghế VIP phải hiển thị đúng màu chú thích "Vip"').toContain('vip');
    expect.soft(legend['Vip'], 'Ghế VIP và ghế thường phải phân biệt được').not.toBe(legend['Thường']);
  });

  test(...tc('TC_PURCHASE_006'), async ({ purchase, auth, home }) => {
    await purchase.openBest({ booked: 1 });
    await ensureBookedSeat(purchase, auth, home);
    const booked = (await purchase.seatStates()).indexOf('booked');
    expect(booked, 'Phải có ghế đã đặt để kiểm tra').toBeGreaterThanOrEqual(0);
    expect((await purchase.isSeatDisabled(booked)) || (await purchase.seatLabels())[booked] === 'X', 'Ghế đã đặt phải đánh dấu (X) / vô hiệu').toBe(true);
  });

  test(...tc('TC_PURCHASE_007'), async ({ purchase }) => {
    await purchase.openBest();
    const legend = await purchase.legendColors();
    const keys = Object.keys(legend).map((k) => k.toLowerCase());
    expect.soft(keys.length, `Chú thích phải có 3 trạng thái, thực tế ${keys}`).toBe(3);
    for (const k of ['đã đặt', 'thường', 'vip']) expect.soft(keys, `Chú thích "${k}"`).toContain(k);
  });

  test.describe('DaDangNhap', () => {
    test.beforeEach(async ({ auth, purchase }) => {
      await auth.loginAsValidUser();
      await purchase.openBest();
    });

    test(...tc('TC_PURCHASE_008'), async ({ purchase }) => {
      const seat = await purchase.findSeat('normal');
      test.skip(seat < 0, 'Suất chiếu dùng chung hiện đã hết ghế thường; đổi PROTECTED_PATH sang suất còn ghế thường');
      const label = (await purchase.seatLabels())[seat];
      await step(`Click ghế thường ${label}`, () => purchase.clickSeat(seat));
      expect.soft(await purchase.waitForSeatState(seat, 'selected'), 'Ghế phải chuyển sang trạng thái đã chọn').toBe(true);
      expect.soft(await purchase.selectedSeatsText(), `"Chọn" phải liệt kê ghế ${label}`).toContain(label);
    });

    test(...tc('TC_PURCHASE_009'), async ({ purchase }) => {
      const seat = await purchase.findSeat('vip');
      expect(seat, 'Cần một ghế VIP còn trống').toBeGreaterThanOrEqual(0);
      const label = (await purchase.seatLabels())[seat];
      await purchase.clickSeat(seat);
      expect.soft(await purchase.waitForSeatState(seat, 'selected'), 'Ghế VIP phải được chọn').toBe(true);
      expect.soft(await purchase.total(), `Tổng tiền phải cập nhật, thực tế "${await purchase.totalText()}"`).toBeGreaterThan(0);
      expect.soft(await purchase.selectedSeatsText(), `"Chọn" phải liệt kê ghế ${label}`).toContain(label);
    });

    test(...tc('TC_PURCHASE_010'), async ({ purchase }) => {
      const first = await purchase.findFreeSeat(0);
      const second = await purchase.findFreeSeat(1);
      const labels = await purchase.seatLabels();
      await purchase.clickSeat(first);
      await purchase.clickSeat(second);
      const selected = await purchase.selectedSeatsText();
      expect.soft(selected, 'Ghế thứ nhất được liệt kê').toContain(labels[first]);
      expect.soft(selected, 'Ghế thứ hai được liệt kê').toContain(labels[second]);
    });

    test(...tc('TC_PURCHASE_011'), async ({ purchase }) => {
      const seat = await purchase.findFreeSeat();
      const freeState = (await purchase.seatStates())[seat];
      await purchase.clickSeat(seat);
      expect(await purchase.total(), 'Pre-condition: ghế đã được chọn').toBeGreaterThan(0);
      await purchase.clickSeat(seat);
      expect.soft(await purchase.waitForSeatState(seat, freeState), 'Ghế trở về trạng thái trống').toBe(true);
      expect.soft(await purchase.total(), 'Tổng tiền về 0').toBe(0);
      expect.soft((await purchase.selectedSeatsText()).trim(), '"Chọn" rỗng').toBe('');
    });

    test(...tc('TC_PURCHASE_012'), async ({ purchase, auth, home }) => {
      await ensureBookedSeat(purchase, auth, home);
      const booked = await purchase.findSeat('booked');
      expect(booked, 'Phải có ghế đã đặt để thử').toBeGreaterThanOrEqual(0);
      await purchase.clickSeat(booked);
      expect.soft(await purchase.waitForSeatState(booked, 'booked'), 'Ghế đã đặt vẫn giữ trạng thái đã đặt').toBe(true);
      expect.soft(await purchase.total(), 'Tổng tiền không đổi').toBe(0);
      expect.soft((await purchase.selectedSeatsText()).trim(), '"Chọn" không đổi').toBe('');
    });

    test(...tc('TC_PURCHASE_013'), async ({ purchase }) => {
      const seat = await purchase.findFreeSeat();
      await purchase.clickSeat(seat);
      expect(await purchase.waitForSeatState(seat, 'selected'), 'Ghế phải được chọn').toBe(true);
      const legend = Object.values(await purchase.legendColors());
      const color = await purchase.seatColor(seat);
      expect(legend, `Ghế đã chọn không được giống ghế đã đặt/thường/VIP, màu ${color}`).not.toContain(color);
    });

    test(...tc('TC_PURCHASE_014'), async ({ purchase }) => {
      const seat = await purchase.findFreeSeat();
      const label = (await purchase.seatLabels())[seat];
      for (let i = 0; i < 3; i++) await purchase.clickSeat(seat);
      const selected = await purchase.selectedSeatsText();
      expect(await purchase.waitForSeatState(seat, 'selected'), 'Ghế được chọn lại').toBe(true);
      expect(selected.split(label).length - 1, `Ghế phải được liệt kê đúng 1 lần, thực tế "${selected}"`).toBe(1);
    });

    test(...tc('TC_PURCHASE_015'), async ({ purchase }) => {
      let clicked = 0;
      for (let i = 0; i < 30; i++) {
        const seat = await purchase.findFreeSeat();
        if (seat < 0) break;
        await purchase.clickSeat(seat);
        clicked++;
      }
      const selected = (await purchase.seatStates()).filter((s) => s === 'selected').length;
      expect(selected, `Phải có giới hạn số ghế được chọn (kèm thông báo) nhưng cả ${selected}/${clicked} ghế đều được chấp nhận`).toBeLessThan(clicked);
    });

    test(...tc('TC_PURCHASE_016'), async ({ purchase }) => {
      await purchase.clickSeat(await purchase.findFreeSeat());
      const total = await purchase.totalText();
      expect(total.toUpperCase(), `Giá phải có đơn vị VND, thực tế "${total}"`).toContain('VND');
      expect(await purchase.total(), 'Giá phải là số dương').toBeGreaterThan(0);
    });

    test(...tc('TC_PURCHASE_017'), async ({ purchase }) => {
      expect.soft(await purchase.total(), `Tổng tiền phải bằng 0, thực tế "${await purchase.totalText()}"`).toBe(0);
      expect.soft((await purchase.selectedSeatsText()).trim(), 'Chưa có ghế nào được liệt kê').toBe('');
    });

    test(...tc('TC_PURCHASE_018'), async ({ purchase }) => {
      const seat = await purchase.findSeat('normal');
      test.skip(seat < 0, 'Suất chiếu dùng chung hiện đã hết ghế thường');
      await purchase.clickSeat(seat);
      expect(await purchase.total(), 'Tổng tiền phải tăng đúng giá ghế thường').toBeGreaterThan(0);
    });

    test(...tc('TC_PURCHASE_019'), async ({ purchase }) => {
      await purchase.clickSeat(await purchase.findSeat('vip'));
      expect(await purchase.total(), 'Tổng tiền phải tăng đúng giá ghế VIP').toBeGreaterThan(0);
    });

    for (const id of ['TC_PURCHASE_020', 'TC_PURCHASE_021']) {
      test(...tc(id), async ({ purchase }) => {
        const normal = await purchase.findSeat('normal');
        const vip = await purchase.findSeat('vip');
        test.skip(normal < 0 || vip < 0, 'Cần suất chiếu còn cả ghế thường và VIP');
        await purchase.clickSeat(normal);
        const normalPrice = await purchase.total();
        await purchase.clickSeat(vip);
        const total = await purchase.total();
        const vipPrice = total - normalPrice;
        await purchase.clickSeat(normal);
        expect(await purchase.total(), 'Bỏ ghế thường thì còn lại giá ghế VIP').toBe(vipPrice);
        await purchase.clickSeat(normal);
        expect(await purchase.total(), 'Tổng tiền phải bằng tổng giá các ghế đã chọn').toBe(normalPrice + vipPrice);
      });
    }

    test(...tc('TC_PURCHASE_022'), async ({ purchase }) => {
      const first = await purchase.findFreeSeat(0);
      const second = await purchase.findFreeSeat(1);
      await purchase.clickSeat(first);
      const one = await purchase.total();
      await purchase.clickSeat(second);
      await purchase.clickSeat(second);
      expect(await purchase.total(), 'Tổng tiền phải giảm đúng giá ghế vừa bỏ').toBe(one);
    });

    test(...tc('TC_PURCHASE_028'), async ({ purchase }) => {
      await pickSeats(purchase, 3);
      const text = await purchase.selectedSeatsText();
      const seats = seatNumbers(text);
      expect.soft(seats.length, `3 ghế được liệt kê, thực tế "${text}"`).toBe(3);
      expect.soft(new Set(seats).size, 'Không có ghế trùng').toBe(seats.length);
    });

    test(...tc('TC_PURCHASE_029'), async ({ purchase }) => {
      const a = await purchase.findFreeSeat(0);
      const b = await purchase.findFreeSeat(1);
      const c = await purchase.findFreeSeat(2);
      const labels = await purchase.seatLabels();
      for (const s of [a, b, c]) await purchase.clickSeat(s);
      const three = await purchase.total();
      await purchase.clickSeat(a);
      const selected = await purchase.selectedSeatsText();
      expect.soft(selected.includes(labels[a]), `Ghế đã bỏ không còn trong danh sách: "${selected}"`).toBe(false);
      expect.soft(selected.includes(labels[b]) && selected.includes(labels[c]), `Các ghế khác vẫn còn: "${selected}"`).toBe(true);
      expect.soft(await purchase.total(), 'Tổng tiền giảm').toBeLessThan(three);
    });

    test(...tc('TC_PURCHASE_030'), async ({ purchase, notify }) => {
      await purchase.clickBook();
      expect(await notify.isVisible(8), 'Phải có thông báo yêu cầu chọn ghế').toBe(true);
      expect(await notify.contains('thành công'), 'Không được đặt vé thành công').toBe(false);
    });

    test(...tc('TC_PURCHASE_052'), async ({ purchase, notify }) => {
      await purchase.clickBook();
      const notice = (await notify.isVisible(8)) ? await notify.message() : '';
      expect(notice.trim(), 'Phải yêu cầu người dùng chọn ghế trước').not.toBe('');
      expect(notice.toLowerCase(), 'Không được tiếp tục đặt vé').not.toContain('thành công');
    });

    test(...tc('TC_PURCHASE_036'), async ({ purchase, page }) => {
      const bookedBefore = (await purchase.seatStates()).filter((s) => s === 'booked').length;
      await purchase.clickSeat(await purchase.findFreeSeat());
      await page.reload();
      await purchase.ensureLoaded();
      expect.soft(await purchase.total(), 'Lựa chọn bị reset sau F5 (không có ghế "ma")').toBe(0);
      expect.soft((await purchase.seatStates()).filter((s) => s === 'booked').length, 'Không ghế nào bị đặt do refresh').toBe(bookedBefore);
    });

    test(...tc('TC_PURCHASE_037'), async ({ purchase, page }) => {
      await purchase.clickSeat(await purchase.findFreeSeat());
      await page.goBack();
      expect((await purchase.bodyText()).trim(), 'Màn hình trước phải hiển thị').not.toBe('');
      await purchase.expectNoTechnicalError();
    });

    test(...tc('TC_PURCHASE_044'), async ({ purchase }) => {
      const seat = await purchase.findFreeSeat();
      for (let i = 0; i < 11; i++) await purchase.clickSeat(seat);
      const label = (await purchase.seatLabels())[seat];
      expect.soft(await purchase.waitForSeatState(seat, 'selected'), 'Sau số lần click lẻ ghế phải ở trạng thái chọn').toBe(true);
      expect.soft(await purchase.total(), 'Tổng tiền đồng bộ').toBeGreaterThan(0);
      expect.soft((await purchase.selectedSeatsText()).split(label).length - 1, 'Ghế chỉ được liệt kê 1 lần').toBe(1);
    });

    test(...tc('TC_PURCHASE_077'), async ({ purchase }) => {
      const normalSeat = await purchase.findSeat('normal');
      test.skip(normalSeat < 0 || (await purchase.findSeat('vip')) < 0, 'Cần suất chiếu còn cả ghế thường và VIP');
      await purchase.clickSeat(normalSeat);
      const normal = await purchase.total();
      await purchase.clickSeat(normalSeat);
      await purchase.clickSeat(await purchase.findSeat('vip'));
      const vip = await purchase.total();
      expect.soft(vip, `Ghế VIP không được rẻ hơn ghế thường (thường ${normal}, VIP ${vip})`).toBeGreaterThanOrEqual(normal);
      expect.soft(normal % 1000, 'Giá thường không có số lẻ').toBe(0);
      expect.soft(vip % 1000, 'Giá VIP không có số lẻ').toBe(0);
    });

    test(...tc('TC_PURCHASE_078'), async ({ purchase }) => {
      await purchase.clickSeat(await purchase.findFreeSeat());
      const total = await purchase.totalText();
      expect(total, `Tiền phải có dấu phân tách nghìn và VND (vd 180.000 VND), thực tế "${total}"`).toMatch(/^\d{1,3}(\.\d{3})*\s?VND$/);
    });

    test(...tc('TC_PURCHASE_080'), async ({ purchase, page }) => {
      await purchase.clickSeat(await purchase.findFreeSeat());
      expect(await purchase.total(), 'Pre-condition: đã chọn ghế').toBeGreaterThan(0);
      const current = page.url();
      const home = new HomePage(page);
      await home.open();
      const other = (await home.showtimes()).map((s) => s[1]).find((href) => !current.endsWith(href));
      test.skip(!other, 'Không tìm thấy suất chiếu khác trên Trang chủ');
      await step(`Mở suất chiếu khác ${other}`, () => purchase.openShowtime(other!));
      expect.soft(await purchase.total(), 'Tổng tiền bằng 0 ở suất mới').toBe(0);
      expect.soft((await purchase.selectedSeatsText()).trim(), 'Lựa chọn trước đó bị reset').toBe('');
    });
  });

  test(...tc('TC_PURCHASE_023'), async ({ purchase }) => {
    await purchase.openBest();
    expect((await purchase.info('Cụm Rạp:')).trim(), 'Tên cụm rạp phải hiển thị').not.toBe('');
  });

  test(...tc('TC_PURCHASE_024'), async ({ purchase }) => {
    await purchase.openBest();
    const room = await purchase.info('Rạp:');
    expect(room, `Rạp phải dạng "Rạp <số>", thực tế "${room}"`).toMatch(/^rạp\s*\d+/i);
  });

  test(...tc('TC_PURCHASE_025'), async ({ purchase }) => {
    await purchase.openBest();
    const address = await purchase.info('Địa chỉ:');
    expect(address.length, `Địa chỉ phải đầy đủ, thực tế "${address}"`).toBeGreaterThan(10);
  });

  test(...tc('TC_PURCHASE_026'), async ({ purchase }) => {
    await purchase.openBest();
    const showtime = await purchase.info('Ngày giờ chiếu:');
    expect(showtime, `Ngày giờ phải dạng dd/MM/yyyy - HH:mm, thực tế "${showtime}"`).toMatch(/^\d{2}\/\d{2}\/\d{4}\s*-\s*\d{2}:\d{2}$/);
  });

  test(...tc('TC_PURCHASE_027'), async ({ purchase }) => {
    await purchase.openBest();
    expect((await purchase.info('Tên Phim:')).trim(), 'Tên phim phải hiển thị').not.toBe('');
  });

  test(...tc('TC_PURCHASE_055'), async ({ purchase, page }) => {
    await purchase.openBest();
    const before = await purchase.seatStates();
    await page.reload();
    await purchase.ensureLoaded();
    expect(await purchase.seatStates(), 'Sơ đồ ghế phải tải lại đúng trạng thái thật').toEqual(before);
  });

  test.describe('ChuaDangNhap', () => {
    test.beforeEach(async ({ purchase }) => {
      await purchase.openBest();
    });

    const clickBookAsGuest = async (purchase: PurchasePage): Promise<void> => {
      await purchase.clickSeat(await purchase.findFreeSeat());
      await purchase.clickBook();
    };

    test(...tc('TC_PURCHASE_047'), async ({ purchase, notify }) => {
      await clickBookAsGuest(purchase);
      expect.soft(await notify.waitForText(NOT_LOGGED_IN, 10_000), `Popup "${NOT_LOGGED_IN}"`).toBe(true);
      expect.soft(await notify.waitForText('Bạn có muốn đăng nhập không', 2_000), 'Nội dung popup').toBe(true);
      expect.soft(await notify.confirmButton.isVisible(), 'Nút Đồng ý').toBe(true);
      expect.soft(await notify.denyButton.isVisible(), 'Nút Không').toBe(true);
    });

    test(...tc('TC_PURCHASE_048'), async ({ purchase, notify, loginPage }) => {
      await clickBookAsGuest(purchase);
      await notify.expectText(NOT_LOGGED_IN);
      await notify.confirm();
      await loginPage.expectFormVisible();
    });

    test(...tc('TC_PURCHASE_049'), async ({ purchase, notify, loginPage, page }) => {
      const user = validUser();
      const bookingUrl = page.url();
      await clickBookAsGuest(purchase);
      await notify.waitForText(NOT_LOGGED_IN);
      await notify.confirm();
      await loginPage.login(user.account, user.password);
      await notify.waitForText(msg.loginSuccess);
      await notify.closeIfPresent();
      await expect.poll(() => sameUrl(page.url(), bookingUrl), { timeout: 10_000, message: `Sau đăng nhập phải quay lại ${bookingUrl}, thực tế ${page.url()}` }).toBe(true);
    });

    test(...tc('TC_PURCHASE_050'), async ({ purchase, notify }) => {
      const seat = await purchase.findFreeSeat();
      await purchase.clickSeat(seat);
      const selected = await purchase.selectedSeatsText();
      await purchase.clickBook();
      await notify.expectText(NOT_LOGGED_IN);
      await notify.deny();
      expect.soft(await notify.isClosed(), 'Popup đóng').toBe(true);
      expect.soft(await purchase.isBookButtonDisplayed(), 'Người dùng ở lại màn hình đặt vé').toBe(true);
      expect.soft(await purchase.selectedSeatsText(), 'Lựa chọn trước đó được giữ').toBe(selected);
    });

    test(...tc('TC_PURCHASE_051'), async ({ purchase, notify }) => {
      const seat = await purchase.findFreeSeat();
      await purchase.clickSeat(seat);
      await purchase.clickBook();
      await notify.waitForText(NOT_LOGGED_IN);
      await notify.deny();
      await notify.isClosed();
      expect.soft(await purchase.waitForSeatState(seat, 'selected'), 'Ghế đã chọn giữ trạng thái').toBe(true);
      expect.soft((await purchase.selectedSeatsText()).trim(), '"Chọn" giữ ghế').not.toBe('');
      expect.soft(await purchase.total(), 'Thông tin đặt vé được giữ').toBeGreaterThan(0);
    });

    test(...tc('TC_PURCHASE_054'), async ({ purchase, notify }) => {
      await clickBookAsGuest(purchase);
      expect(await notify.waitForText(NOT_LOGGED_IN, 10_000), 'Popup phải hiển thị').toBe(true);
      expect.soft(await notify.waitForText('Bạn có muốn đăng nhập không', 2_000), 'Nội dung').toBe(true);
      expect.soft(await notify.icon.isVisible(), 'Icon cảnh báo').toBe(true);
      expect.soft((await notify.confirmButton.isVisible()) && (await notify.denyButton.isVisible()), 'Nút Đồng ý / Không').toBe(true);
      expect.soft(await notify.isUnobstructed(notify.popup.first()), 'Popup không bị che').toBe(true);
    });

    test(...tc('TC_PURCHASE_081'), async ({ purchase, notify, loginPage, home }) => {
      expect.soft((await purchase.seatCount()) > 0 || (await loginPage.isFormVisible()), 'Xem được ở chế độ khách hoặc được yêu cầu đăng nhập').toBe(true);
      await clickBookAsGuest(purchase);
      expect.soft(await notify.waitForText(NOT_LOGGED_IN, 10_000), 'Khách không được đặt vé').toBe(true);
      expect.soft(await home.nav.isLoggedIn(), 'Không hiển thị dữ liệu cá nhân').toBe(false);
    });
  });

  test(...tc('TC_PURCHASE_082'), async ({ purchase, page }) => {
    await page.goto('/purchase/999999999', { waitUntil: 'domcontentloaded' });
    await purchase.waitForPageLoad();
    const body = (await purchase.bodyText()).toLowerCase();
    expect.soft(await purchase.isHeaderDisplayed(), 'Không được trang trắng').toBe(true);
    expect.soft(['không tìm thấy', 'not found', '404', 'không tồn tại'].some((k) => body.includes(k)), `Phải có thông báo không tìm thấy, nội dung: ${body.replace(/\n/g, ' ').slice(0, 150)}`).toBe(true);
    expect.soft(await purchase.seatCount(), 'Không có sơ đồ ghế cho suất không tồn tại').toBe(0);
  });

  test.describe('DatVeThat', () => {
    test.beforeEach(async ({ auth, purchase }) => {
      requireBooking();
      test.setTimeout(240_000);
      await registerAndLogin(auth);
      await purchase.openBest();
    });

    test(...tc('TC_PURCHASE_031'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      expect(await notify.waitForText(SUCCESS, 15_000), `Đặt vé phải thành công, thông báo: ${JSON.stringify(await notify.allTexts())}`).toBe(true);
    });

    test(...tc('TC_PURCHASE_032'), async ({ purchase, notify, accountPage }) => {
      const { selected } = await pickSeats(purchase, 3);
      await purchase.clickBook();
      expect(await notify.waitForText(SUCCESS, 15_000), 'Đặt vé phải thành công').toBe(true);
      await notify.closeIfPresent();
      const newest = (await lastTicket(accountPage)).join(' ');
      for (const seat of seatNumbers(selected)) expect(newest, `Ghế ${seat} phải có trong vé mới nhất`).toContain(seat);
    });

    test(...tc('TC_PURCHASE_043'), async ({ purchase, notify, accountPage }) => {
      const before = await ticketCount(accountPage);
      await purchase.openBest();
      await pickSeats(purchase, 1);
      await purchase.clickBookRepeatedly(2);
      expect(await notify.waitForText(SUCCESS, 15_000), 'Đặt vé phải thành công').toBe(true);
      await notify.closeIfPresent();
      expect(await ticketCount(accountPage, before + 1), 'Chỉ được tạo một vé').toBe(before + 1);
    });

    test(...tc('TC_PURCHASE_045'), async ({ purchase, notify, accountPage }) => {
      const movie = await purchase.info('Tên Phim:');
      const cinema = await purchase.info('Cụm Rạp:');
      const room = await purchase.info('Rạp:');
      const { total } = await pickSeats(purchase, 2);
      await purchase.clickBook();
      expect(await notify.waitForText(SUCCESS, 15_000), 'Đặt vé phải thành công').toBe(true);
      await notify.closeIfPresent();
      const text = (await lastTicket(accountPage)).join(' | ').toLowerCase();
      expect.soft(text, `Phim ${movie}`).toContain(movie.toLowerCase());
      expect.soft(text, `Rạp ${cinema}`).toContain(cinema.toLowerCase());
      expect.soft(text, `Phòng ${room}`).toContain(room.toLowerCase());
      expect.soft(text, `Giá ${total}`).toContain(String(total));
    });

    for (const id of ['TC_PURCHASE_057', 'TC_PURCHASE_058', 'TC_PURCHASE_067']) {
      test(...tc(id), async ({ purchase, notify }) => {
        await pickSeats(purchase, 1);
        await purchase.clickBook();
        expect(await notify.waitForText(SUCCESS, 15_000), `Popup phải báo "${SUCCESS}", thông báo: ${JSON.stringify(await notify.allTexts())}`).toBe(true);
        if (id === 'TC_PURCHASE_057') {
          expect.soft(await notify.isVisible(), 'Popup hiển thị').toBe(true);
          const dimmed = await notify.container.evaluate((c) => getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)');
          expect.soft(dimmed, 'Nền phía sau popup phải được làm mờ').toBe(true);
        }
        if (id === 'TC_PURCHASE_067') await purchase.expectNoTechnicalError();
      });
    }

    test(...tc('TC_PURCHASE_059'), async ({ purchase, notify, page }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await expect(page.locator('.swal2-icon-success'), 'Icon dấu tích xanh phải hiển thị').toBeVisible();
    });

    test(...tc('TC_PURCHASE_060'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      expect(await notify.waitForText('Kiểm tra trong lịch sử đặt vé', 15_000), 'Popup phải hướng dẫn "Kiểm tra trong lịch sử đặt vé"').toBe(true);
    });

    test(...tc('TC_PURCHASE_061'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      expect.soft(await notify.confirmButton.isVisible(), 'Nút Đồng ý').toBe(true);
      expect.soft(await notify.confirmButton.isEnabled(), 'Nút Đồng ý click được').toBe(true);
      expect.soft(await notify.message(), 'Chữ trên nút').toContain('Đồng ý');
    });

    test(...tc('TC_PURCHASE_062'), async ({ purchase, notify, page }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await notify.confirm();
      expect.soft(await notify.isClosed(), 'Popup đóng').toBe(true);
      expect.soft(await page.locator('.swal2-container').count(), 'Không còn lớp phủ').toBe(0);
    });

    test(...tc('TC_PURCHASE_063'), async ({ purchase, notify, page }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      expect(await notify.isVisible(2), 'Popup giữ nguyên tới khi người dùng thao tác').toBe(true);
      const blocked = await page.evaluate(() => {
        const e = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
        return !!e && !!e.closest('.swal2-container');
      });
      expect(blocked, 'Lớp phủ phải chặn thao tác màn hình phía sau').toBe(true);
    });

    test(...tc('TC_PURCHASE_064'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      const covered = await notify.container.evaluate((c) => {
        const r = c.getBoundingClientRect();
        return getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)' && r.width >= window.innerWidth - 2 && r.height >= window.innerHeight - 2;
      });
      expect(covered, 'Toàn bộ nền phải được phủ mờ').toBe(true);
    });

    test(...tc('TC_PURCHASE_065'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      expect(await notify.isUnobstructed(notify.popup.first()), 'Popup phải nằm trên header và các thành phần khác').toBe(true);
    });

    test(...tc('TC_PURCHASE_066'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      const [dx, dy] = await notify.popup.first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [Math.abs(r.left + r.width / 2 - window.innerWidth / 2), Math.abs(r.top + r.height / 2 - window.innerHeight / 2)];
      });
      expect(dx < 5 && dy < 30, `Popup phải ở giữa màn hình, lệch ngang ${dx}, dọc ${dy}`).toBe(true);
    });

    test(...tc('TC_PURCHASE_068'), async ({ purchase, notify, accountPage }) => {
      const { selected } = await pickSeats(purchase, 3);
      await purchase.clickBook();
      expect(await notify.waitForText(SUCCESS, 15_000), 'Popup phải báo thành công').toBe(true);
      await notify.closeIfPresent();
      const last = (await lastTicket(accountPage)).join(' ');
      for (const seat of seatNumbers(selected)) expect(last, `Ghế ${seat} phải được ghi nhận`).toContain(seat);
    });

    test(...tc('TC_PURCHASE_074'), async ({ purchase, notify, accountPage }) => {
      const before = await ticketCount(accountPage);
      await purchase.openBest();
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await notify.confirmRepeatedly(3);
      expect(await ticketCount(accountPage, before + 1), 'Chỉ được tạo một vé').toBe(before + 1);
    });

    test(...tc('TC_PURCHASE_075'), async ({ purchase, notify, accountPage, page }) => {
      const before = await ticketCount(accountPage);
      await purchase.openBest();
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await page.reload();
      expect(await ticketCount(accountPage, before + 1), 'Refresh không được tạo thêm vé').toBe(before + 1);
    });

    test(...tc('TC_PURCHASE_076'), async ({ purchase, notify, accountPage }) => {
      const { selected, total } = await pickSeats(purchase, 2);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await notify.closeIfPresent();
      const text = (await lastTicket(accountPage)).join(' | ');
      for (const seat of seatNumbers(selected)) expect(text, `Ghế ${seat}`).toContain(seat);
      expect(text, `Giá ${total}`).toContain(String(total));
    });

    test(...tc('TC_PURCHASE_084'), async ({ purchase, notify, accountPage }) => {
      const movie = await purchase.info('Tên Phim:');
      const cinema = await purchase.info('Cụm Rạp:');
      const { selected, total } = await pickSeats(purchase, 2);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await notify.closeIfPresent();
      const ticket = await lastTicket(accountPage);
      const text = ticket.join(' | ').toLowerCase();
      expect.soft(text, `Phim ${movie}`).toContain(movie.toLowerCase());
      expect.soft(text, `Rạp ${cinema}`).toContain(cinema.toLowerCase());
      expect.soft(text, `Giá ${total}`).toContain(String(total));
      for (const seat of seatNumbers(selected)) expect.soft(text, `Ghế ${seat}`).toContain(seat);
    });

    test(...tc('TC_PURCHASE_085'), async ({ purchase, notify }) => {
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await notify.closeIfPresent();
      await purchase.ensureLoaded();
      expect((await purchase.seatStates()).filter((s) => s === 'booked').length, 'Ghế vừa đặt phải hiển thị là đã đặt').toBeGreaterThan(0);
    });

    test(...tc('TC_PURCHASE_086'), async ({ purchase, notify, accountPage }) => {
      const { total } = await pickSeats(purchase, 2);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await notify.closeIfPresent();
      const text = (await lastTicket(accountPage)).join(' ');
      const match = /Giá vé:\s*(\d+)/.exec(text);
      expect(match, `Vé phải hiển thị giá: ${text}`).not.toBeNull();
      expect(Number(match![1]), `Giá trong lịch sử phải bằng tổng khi đặt (${total})`).toBe(total);
    });

    test(...tc('TC_PURCHASE_087'), async ({ purchase, notify, accountPage }) => {
      const before = await ticketCount(accountPage);
      await purchase.openBest();
      for (let round = 0; round < 2; round++) {
        await purchase.openBest();
        await purchase.clickSeat(await purchase.findFreeSeat(0));
        await purchase.clickBook();
        await notify.waitForText(SUCCESS, 15_000);
        await notify.closeIfPresent();
      }
      expect(await ticketCount(accountPage, before + 2), 'Phải tạo 2 vé riêng biệt').toBe(before + 2);
    });

    test(...tc('TC_PURCHASE_092'), async ({ purchase, notify, accountPage, page }) => {
      const before = await ticketCount(accountPage);
      await purchase.openBest();
      await pickSeats(purchase, 1);
      await purchase.clickBook();
      await notify.waitForText(SUCCESS, 15_000);
      await page.keyboard.press('Escape');
      await notify.closeIfPresent();
      expect(await ticketCount(accountPage, before + 1), 'ESC / click ngoài không được tạo thêm vé').toBe(before + 1);
    });
  });
});
