import { Page } from '@playwright/test';
import { env } from '../config/env';
import detailData from '../data/detail.json';
import { expect, step, test } from '../src/fixtures/base.test';
import { DetailPage } from '../src/pages/detail.page';
import { HomePage } from '../src/pages/home.page';
import { trackDialogs } from '../src/utils/network';
import { logger } from '../src/utils/logger';
import { tc } from '../src/utils/test-data';

const sameUrl = (a: string, b: string): boolean => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');

function parseShowtime(text: string): Date | null {
  const m = /(\d{2})-(\d{2})-(\d{4})\s*~\s*(\d{2}):(\d{2})/.exec(text);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5])) : null;
}

async function movieLink(home: HomePage): Promise<string> {
  const wanted = detailData._common.movie.toLowerCase();
  const cards = await home.movieCards();
  expect(cards.length, 'Trang chủ phải có phim').toBeGreaterThan(0);
  const found = cards.find((c) => c.title.toLowerCase().includes(wanted));
  if (!found) test.info().annotations.push({ type: 'warning', description: `Phim "${wanted}" không có trên Trang chủ - dùng phim đầu tiên` });
  return (found ?? cards[0]).href;
}

async function openMovie(home: HomePage, detail: DetailPage): Promise<string> {
  const link = await movieLink(home);
  await detail.open(link);
  return link;
}

async function mockMovie(page: Page, mutate: (content: Record<string, unknown>) => void): Promise<void> {
  let intercepted = 0;
  await page.route(/QuanLyRap\/LayThongTinLichChieuPhim|QuanLyPhim\/LayThongTinPhim/, async (route) => {
    const response = await route.fetch();
    const json = (await response.json()) as Record<string, unknown> & { content?: Record<string, unknown> };
    mutate(json.content ?? json);
    intercepted++;
    logger.info(`  MOCK: đã chỉnh response ${route.request().url()} (lần ${intercepted})`);
    await route.fulfill({ response, json });
  });
}

test.use({ serviceWorkers: 'block' });

test.describe('ChiTietPhim', () => {
  test(...tc('MOVIE_DETAIL_001', '@smoke'), async ({ home, detail, page }) => {
    await step('Nhấn MUA VÉ của phim đầu tiên', () => home.clickMovieBuyButton(0));
    await expect.poll(() => page.url().includes('/detail/'), { timeout: 15_000, message: 'Trang chi tiết phim phải mở' }).toBe(true);
    await detail.ensureLoaded();
    expect.soft(await detail.isLoaded(), 'Đã tải dữ liệu phim').toBe(true);
    expect.soft(await detail.releaseDate(), 'Ngày phát hành').not.toBe('');
    expect.soft(await detail.duration(), 'Thời lượng').not.toBe('');
    expect.soft(await detail.scoreText(), 'Điểm đánh giá').not.toBe('');
    expect.soft(await detail.isBuyButtonDisplayed(), 'Nút Mua vé').toBe(true);
    expect.soft(await detail.hasHorizontalScrollbar(), 'Không tràn ngang').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_002'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const poster = await detail.posterInfo();
    expect(poster.url, 'Phải có ảnh poster').not.toBe('');
    expect(poster.ok, `Poster phải tải được: ${JSON.stringify(poster)}`).toBe(true);
  });

  test(...tc('MOVIE_DETAIL_003'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const date = await detail.releaseDate();
    expect(date, `Ngày phát hành phải dạng dd.MM.yyyy, thực tế "${date}"`).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    const [d, m, y] = date.split('.').map(Number);
    const real = new Date(y, m - 1, d);
    expect(real.getFullYear() === y && real.getMonth() === m - 1 && real.getDate() === d, `Ngày phát hành không phải ngày thật: ${date}`).toBe(true);
  });

  test(...tc('MOVIE_DETAIL_004'), async ({ home, detail }) => {
    const link = await movieLink(home);
    const card = (await home.movieCards()).find((c) => c.href === link);
    await detail.open(link);
    const title = await detail.title();
    expect(title, 'Tên phim phải hiển thị').not.toBe('');
    expect(card?.title.toLowerCase(), `Tên phim phải khớp Trang chủ: "${card?.title}" so với "${title}"`).toBe(title.toLowerCase());
  });

  test(...tc('MOVIE_DETAIL_005'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const duration = await detail.duration();
    expect(duration, `Thời lượng phải dạng "<số> phút", thực tế "${duration}"`).toMatch(/^\d+\s*phút$/);
  });

  test(...tc('MOVIE_DETAIL_006'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const score = await detail.scoreText();
    const value = Number(score.replace(',', '.'));
    expect(Number.isNaN(value), `Điểm không phải số: "${score}"`).toBe(false);
    expect(value, `Điểm phải trong khoảng 0-10, thực tế ${score}`).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(10);
  });

  test(...tc('MOVIE_DETAIL_007'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const score = Number((await detail.scoreText()).replace(',', '.'));
    const expected = Math.round(score / 2);
    expect.soft(await detail.starCount(), 'Tổng cộng 5 sao').toBe(5);
    expect.soft(await detail.filledStars(), `Số sao tô màu với điểm ${score}`).toBe(expected);
  });

  test(...tc('MOVIE_DETAIL_008'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    const before = page.url();
    const scrollBefore = await detail.scrollY();
    expect(await detail.isBuyButtonDisplayed(), 'Nút Mua vé hiển thị').toBe(true);
    await detail.clickBuy();
    await expect
      .poll(async () => page.url() !== before || (await detail.scrollY()) !== scrollBefore, { timeout: 8_000, message: 'Mua vé phải chuyển trang hoặc cuộn tới suất chiếu' })
      .toBe(true);
  });

  test(...tc('MOVIE_DETAIL_009'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const brands = await detail.brandNames();
    expect(brands.length, 'Phim phải liệt kê các cụm rạp có suất chiếu').toBeGreaterThan(0);
    expect(brands.every((b) => b.trim() !== ''), `Mỗi cụm rạp cần tên/logo: ${brands}`).toBe(true);
  });

  test(...tc('MOVIE_DETAIL_010'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const groups = await detail.showtimeGroups();
    expect(groups.length, 'Phải hiển thị tên rạp').toBeGreaterThan(0);
    for (const [name] of groups) expect(name.trim() === '' || name.includes('undefined'), `Tên rạp không hợp lệ: "${name}"`).toBe(false);
  });

  test(...tc('MOVIE_DETAIL_011'), async ({ home, detail }) => {
    await openMovie(home, detail);
    expect((await detail.brandNames()).length, 'Logo rạp phải hiển thị').toBeGreaterThan(0);
    expect(await detail.brandLogoProblems(), 'Logo rạp lỗi hoặc méo').toEqual([]);
  });

  test(...tc('MOVIE_DETAIL_012'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const groups = await detail.showtimeGroups();
    expect(groups.length, 'Phải hiển thị suất chiếu').toBeGreaterThan(0);
    for (const group of groups) expect(group.length, `Rạp "${group[0]}" không có suất chiếu nào`).toBeGreaterThan(1);
  });

  test(...tc('MOVIE_DETAIL_013'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const showtimes = await detail.showtimes();
    expect(showtimes.length, 'Phải hiển thị suất chiếu').toBeGreaterThan(0);
    const invalid = showtimes.map((s) => s[0]).filter((t) => !/^\d{2}-\d{2}-\d{4}\s*~\s*\d{2}:\d{2}$/.test(t));
    expect(invalid, 'Suất chiếu không đúng định dạng dd-MM-yyyy ~ HH:mm').toEqual([]);
  });

  test(...tc('MOVIE_DETAIL_014'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    const showtimes = await detail.showtimes();
    expect(showtimes.length, 'Phải hiển thị suất chiếu').toBeGreaterThan(0);
    const href = showtimes[0][1];
    await step(`Chọn suất chiếu ${showtimes[0][0]}`, () => detail.clickShowtime(0));
    await expect.poll(() => page.url().endsWith(href), { timeout: 10_000, message: `URL phải kết thúc bằng ${href}, thực tế ${page.url()}` }).toBe(true);
    expect((await detail.bodyText()).trim(), 'Màn hình đặt vé không được trắng').not.toBe('');
  });

  test(...tc('MOVIE_DETAIL_015'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    const brandCount = await detail.brandTabs.count();
    let pastIndex = -1;
    let pastBrand = -1;
    for (let brand = 0; brand < brandCount && pastIndex < 0; brand++) {
      await detail.clickBrand(brand);
      const showtimes = await detail.showtimes();
      const i = showtimes.findIndex((s) => { const t = parseShowtime(s[0]); return !!t && t < new Date(); });
      if (i >= 0) { pastIndex = i; pastBrand = brand; }
    }
    test.skip(pastIndex < 0, 'Phim này không có suất chiếu trong quá khứ để kiểm thử');
    await detail.clickBrand(pastBrand);
    const before = page.url();
    await step(`Click suất chiếu đã qua #${pastIndex} của cụm #${pastBrand}`, () => detail.clickShowtime(pastIndex));
    const opened = await expect.poll(() => page.url() !== before && page.url().includes('/purchase/'), { timeout: 5_000 }).toBe(true).then(() => true, () => false);
    expect(opened, 'Suất chiếu đã qua không được mở màn hình đặt vé').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_016'), async ({ home, detail, page }) => {
    await mockMovie(page, (c) => { c.heThongRapChieu = []; });
    await openMovie(home, detail);
    expect(await detail.brandTabs.count(), 'Pre-condition: phim không có suất chiếu (mock API)').toBe(0);
    const body = (await detail.bodyText()).toLowerCase();
    expect.soft(/không có (suất|lịch)/.test(body), 'Phải hiển thị trạng thái "không có suất chiếu"').toBe(true);
    expect.soft(await detail.hasHorizontalScrollbar(), 'Không vỡ bố cục').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_033'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const groups = await detail.showtimeGroups();
    expect(groups.length, 'Phải hiển thị suất chiếu').toBeGreaterThan(0);
    const duplicates: string[] = [];
    for (const [name, ...times] of groups) times.forEach((t, i) => { if (times.indexOf(t) !== i) duplicates.push(`${name} -> ${t}`); });
    expect(duplicates, 'Suất chiếu bị trùng').toEqual([]);
  });

  test(...tc('MOVIE_DETAIL_039'), async ({ home, detail }) => {
    await openMovie(home, detail);
    test.skip((await detail.brandTabs.count()) < 2, 'Phim cần có suất chiếu ở ít nhất 2 cụm rạp');
    const first = await detail.showtimeGroups();
    await detail.clickBrand(1);
    const second = await detail.showtimeGroups();
    expect.soft(second.length, 'Cụm mới phải có suất chiếu').toBeGreaterThan(0);
    for (const group of second) expect.soft(first.some((g) => JSON.stringify(g) === JSON.stringify(group)), `Vẫn còn dữ liệu của rạp trước: ${group}`).toBe(false);
  });

  test(...tc('MOVIE_DETAIL_040'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const groups = await detail.showtimeGroups();
    expect(groups.length, 'Phải hiển thị suất chiếu').toBeGreaterThan(0);
    const unsorted: string[] = [];
    for (const [name, ...times] of groups) {
      let previous: Date | null = null;
      for (const t of times) {
        const current = parseShowtime(t);
        if (!current) unsorted.push(`${name}: không đọc được "${t}"`);
        else if (previous && current < previous) unsorted.push(`${name}: ${t} sớm hơn suất trước`);
        previous = current;
      }
    }
    expect(unsorted, 'Suất chiếu phải sắp xếp tăng dần').toEqual([]);
  });

  test(...tc('MOVIE_DETAIL_050'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const brands = await detail.brandTabs.count();
    expect(brands, 'Phim phải liệt kê cụm rạp').toBeGreaterThan(0);
    const names = await detail.brandNames();
    const empty: string[] = [];
    for (let i = 0; i < brands; i++) {
      await detail.clickBrand(i);
      if ((await detail.showtimes()).length === 0) empty.push(names[i]);
    }
    expect(empty, 'Cụm rạp không có suất chiếu phải bị ẩn hoặc có trạng thái trống').toEqual([]);
    expect(await detail.hasHorizontalScrollbar(), 'Không vỡ bố cục').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_035'), async ({ home, detail, purchase }) => {
    await openMovie(home, detail);
    const title = await detail.title();
    const groups = await detail.showtimeGroups();
    expect(groups.length > 0 && groups[0].length >= 2, 'Cần có ít nhất một suất chiếu').toBe(true);
    const [cinema, showtime] = [groups[0][0], groups[0][1]];
    await detail.clickShowtime(0);
    await purchase.ensureLoaded();
    expect.soft((await purchase.info('Tên Phim:')).toLowerCase(), `Phim trên màn đặt vé so với "${title}"`).toBe(title.toLowerCase());
    expect.soft((await purchase.info('Cụm Rạp:')).toLowerCase(), `Rạp trên màn đặt vé so với "${cinema}"`).toContain(cinema.toLowerCase());
    const shown = await purchase.info('Ngày giờ chiếu:');
    const date = /(\d{2})[-/](\d{2})[-/](\d{4})/.exec(showtime);
    const time = /(\d{2}:\d{2})/.exec(showtime);
    if (date) expect.soft(shown, `Ngày trên màn đặt vé so với ${showtime}`).toContain(`${date[1]}/${date[2]}/${date[3]}`);
    if (time) expect.soft(shown, `Giờ trên màn đặt vé so với ${showtime}`).toContain(time[1]);
  });

  test(...tc('MOVIE_DETAIL_046'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    const title = await detail.title();
    const detailUrl = page.url();
    await detail.clickShowtime(0);
    await expect.poll(() => page.url().includes('/purchase/'), { timeout: 10_000, message: 'Màn hình đặt vé phải mở' }).toBe(true);
    await page.goBack();
    await detail.ensureLoaded();
    expect.soft(sameUrl(page.url(), detailUrl), `Phải quay lại ${detailUrl}, thực tế ${page.url()}`).toBe(true);
    expect.soft(await detail.title(), 'Dữ liệu phim đã tải đầy đủ').toBe(title);
  });

  const menuCases: [string, string][] = [
    ['MOVIE_DETAIL_019', 'Lịch Chiếu'],
    ['MOVIE_DETAIL_020', 'Cụm Rạp'],
    ['MOVIE_DETAIL_021', 'Tin Tức'],
    ['MOVIE_DETAIL_022', 'Ứng Dụng'],
  ];
  for (const [id, menu] of menuCases) {
    test(...tc(id), async ({ home, detail, page }) => {
      await openMovie(home, detail);
      await detail.clickMenu(menu);
      await expect.poll(() => sameUrl(page.url(), env.baseUrl), { timeout: 10_000, message: `Phải về Trang chủ, thực tế ${page.url()}` }).toBe(true);
    });
  }

  test(...tc('MOVIE_DETAIL_023'), async ({ home, detail, loginPage }) => {
    await openMovie(home, detail);
    await detail.nav.goToLogin();
    await loginPage.expectFormVisible();
  });

  test(...tc('MOVIE_DETAIL_024'), async ({ home, detail, registerPage }) => {
    await openMovie(home, detail);
    await detail.nav.goToRegister();
    await registerPage.expectFormVisible();
  });

  test(...tc('MOVIE_DETAIL_025'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    expect.soft(await detail.logo.isVisible(), 'Logo hiển thị').toBe(true);
    expect.soft(await detail.isLogoLoaded(), 'Logo tải được (không vỡ ảnh)').toBe(true);
    await detail.logo.click();
    await expect.poll(() => sameUrl(page.url(), env.baseUrl), { timeout: 10_000, message: `Logo phải về Trang chủ, thực tế ${page.url()}` }).toBe(true);
  });

  test(...tc('MOVIE_DETAIL_026'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    expect.soft(await detail.isHeaderDisplayed(), 'Header').toBe(true);
    expect.soft(await detail.title(), 'Tên phim').not.toBe('');
    expect.soft(await detail.isBuyButtonDisplayed(), 'Nút Mua vé').toBe(true);
    expect.soft(await detail.brandTabs.count(), 'Khu vực suất chiếu').toBeGreaterThan(0);
    expect.soft(await detail.hasHorizontalScrollbar(), 'Không tràn ngang').toBe(false);
    const overlap = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)?.getBoundingClientRect() ?? null;
      const a = r('h1'), b = r('#cinemaList');
      if (!a || !b) return false;
      return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    });
    expect.soft(overlap, 'Tên phim không được đè lên khu vực suất chiếu').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_027'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const title = await detail.title();
    await detail.scrollToBottom();
    expect.soft(await detail.hasHorizontalScrollbar(), 'Không tràn ngang ở cuối trang').toBe(false);
    await detail.scrollToTop();
    expect.soft(await detail.title(), 'Dữ liệu giữ nguyên sau khi cuộn').toBe(title);
    expect.soft(await detail.isHeaderDisplayed(), 'Header vẫn hiển thị').toBe(true);
  });

  test(...tc('MOVIE_DETAIL_031'), async ({ home, detail, page }) => {
    await openMovie(home, detail);
    const title = await detail.title();
    const date = await detail.releaseDate();
    await page.reload();
    await detail.waitForPageLoad();
    await detail.ensureLoaded();
    expect.soft(await detail.title(), 'Tên phim sau F5').toBe(title);
    expect.soft(await detail.releaseDate(), 'Ngày phát hành sau F5').toBe(date);
    expect.soft(await detail.brandTabs.count(), 'Suất chiếu sau F5').toBeGreaterThan(0);
  });

  test(...tc('MOVIE_DETAIL_036'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const tabs = ['Lịch chiếu', 'Thông tin', 'Đánh giá'];
    expect(await detail.hasTabs(...tabs), 'Trang phải có các tab Lịch chiếu, Thông tin, Đánh giá').toBe(true);
    for (const tab of tabs) {
      await detail.clickByText(tab);
      expect.soft(await detail.isTextDisplayed(tab), `Tab ${tab} vẫn hiển thị`).toBe(true);
    }
  });

  test(...tc('MOVIE_DETAIL_037'), async ({ home, detail }) => {
    await openMovie(home, detail);
    const body = (await detail.bodyText()).toLowerCase();
    expect(body.includes('mô tả') || body.includes('nội dung'), 'Phải hiển thị mô tả/nội dung phim').toBe(true);
    expect(await detail.hasHorizontalScrollbar(), 'Mô tả dài không được vỡ bố cục').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_038'), async ({ home, detail }) => {
    await openMovie(home, detail);
    await detail.clickPlay();
    await expect.poll(() => detail.isTrailerOpen(), { timeout: 10_000, message: 'Trình phát trailer phải mở' }).toBe(true);
    const source = (await detail.trailerSource()).toLowerCase();
    expect(source.includes('youtube') || source.includes('video'), `Trình phát phải tải video: ${source}`).toBe(true);
    await detail.closeTrailer();
    expect(await detail.isTrailerClosed(), 'Đóng trailer phải gỡ/dừng trình phát').toBe(true);
  });

  test(...tc('MOVIE_DETAIL_041'), async ({ home, detail, page }) => {
    await mockMovie(page, (c) => { c.danhGia = 0; });
    await openMovie(home, detail);
    expect(['0', '0.0'], 'Pre-condition: phim có điểm 0 (mock API)').toContain(await detail.scoreText());
    expect.soft(await detail.filledStars(), '0 sao cho điểm 0').toBe(0);
    const body = await detail.bodyText();
    expect.soft(body.toLowerCase().includes('nan') || body.includes('undefined'), 'Không hiển thị NaN / undefined').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_042'), async ({ home, detail }) => {
    const wrong: string[] = [];
    let checked = 0;
    for (const link of await home.movieCardLinks()) {
      if (checked++ >= 10) break;
      await detail.open(link);
      if (!(await detail.isLoaded())) continue;
      const score = Number((await detail.scoreText()).replace(',', '.'));
      const expected = Math.round(score / 2);
      const filled = await detail.filledStars();
      if (filled !== expected) wrong.push(`${await detail.title()}: điểm ${score} -> ${filled} sao, mong đợi ${expected}`);
    }
    expect(wrong, 'Số sao sai').toEqual([]);
  });

  test(...tc('MOVIE_DETAIL_043'), async ({ home, detail, page }) => {
    const longTitle = 'Tên phim rất dài dùng để kiểm tra bố cục khi vượt quá một trăm ký tự '.repeat(2);
    await mockMovie(page, (c) => { c.tenPhim = longTitle; });
    await openMovie(home, detail);
    expect((await detail.title()).length, 'Pre-condition: tên phim > 100 ký tự (mock API)').toBeGreaterThan(100);
    expect.soft(await detail.isBuyButtonDisplayed(), 'Nút Mua vé vẫn hiển thị').toBe(true);
    expect.soft(await detail.hasHorizontalScrollbar(), 'Tên dài không được vỡ bố cục').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_017'), async ({ detail }) => {
    await detail.openRaw('/detail/999999999');
    expect.soft(await detail.title(), 'Không được hiển thị dữ liệu phim cho ID không tồn tại').toBe('');
    const body = (await detail.bodyText()).toLowerCase();
    expect.soft(['không tìm thấy', 'not found', '404', 'không tồn tại'].some((k) => body.includes(k)), `Phải có thông báo không tìm thấy, nội dung: ${body.replace(/\n/g, ' ').slice(0, 150)}`).toBe(true);
  });

  const abnormalIds: [string, string[]][] = [
    ['MOVIE_DETAIL_018', ['105322', 'abc']],
    ['MOVIE_DETAIL_032', ['-1', '0', 'abc', '999999999999']],
  ];
  for (const [id, ids] of abnormalIds) {
    test(...tc(id), async ({ detail, page }) => {
      const dialogs = trackDialogs(page);
      for (const movieId of ids) {
        await step(`Mở /detail/${movieId}`, () => detail.openRaw(`/detail/${movieId}`));
        expect(await detail.isHeaderDisplayed(), `Header phải còn hiển thị với ID ${movieId}`).toBe(true);
        expect(dialogs, `Không được có alert với ID ${movieId}`).toEqual([]);
        await detail.expectNoTechnicalError();
      }
    });
  }

  test(...tc('MOVIE_DETAIL_045'), async ({ detail, page }) => {
    const dialogs = trackDialogs(page);
    for (const path of ['/detail/%3Cscript%3Ealert(1)%3C/script%3E', "/detail/1'%20OR%20'1'='1"]) {
      await step(`Mở ${path}`, async () => {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await detail.waitForPageLoad();
      });
      expect(dialogs, `Script không được chạy: ${path}`).toEqual([]);
      const injected = await page.evaluate(() => Array.from(document.scripts).some((s) => (s.textContent ?? '').includes('alert(1)')));
      expect(injected, `Payload không được chèn vào trang: ${path}`).toBe(false);
      expect(await detail.isHeaderDisplayed(), `Header phải còn hiển thị (không trang trắng): ${path}`).toBe(true);
      await detail.expectNoTechnicalError();
    }
  });

  test(...tc('MOVIE_DETAIL_044'), async ({ home, detail }) => {
    await openMovie(home, detail);
    expect.soft(await detail.title(), 'Thông tin phim hiển thị').not.toBe('');
    expect.soft(await detail.brandTabs.count(), 'Suất chiếu hiển thị').toBeGreaterThan(0);
    expect.soft(await detail.nav.isLoggedIn(), 'Người dùng chưa đăng nhập').toBe(false);
  });

  test(...tc('MOVIE_DETAIL_048'), async ({ home, context }) => {
    const link = await movieLink(home);
    const tab = await context.newPage();
    const tabDetail = new DetailPage(tab);
    await tabDetail.open(new URL(link, env.baseUrl).toString());
    expect.soft(await tabDetail.title(), 'Trang tải dữ liệu mà không cần đi từ Trang chủ').not.toBe('');
    expect.soft(await tabDetail.brandTabs.count(), 'Suất chiếu tải được').toBeGreaterThan(0);
    expect.soft((await tabDetail.bodyText()).toLowerCase(), 'Không có 404').not.toContain('404');
  });
});
