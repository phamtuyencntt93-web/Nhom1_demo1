import { Page } from '@playwright/test';
import { env } from '../config/env';
import trangchu from '../data/trangchu.json';
import { expect, step, test } from '../src/fixtures/base.test';
import { DROPDOWN, HomePage } from '../src/pages/home.page';
import { tc } from '../src/utils/test-data';

const C = trangchu._common;
const list = (key: keyof typeof C): string[] => C[key].split(',');
const sameUrl = (a: string, b: string): boolean => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');

async function selectCriteria(home: HomePage, withShowtime: boolean): Promise<string[]> {
  const movie = await home.selectOption(DROPDOWN.MOVIE, C.movie);
  const cinema = await home.selectOption(DROPDOWN.CINEMA, C.cinema);
  const showtime = withShowtime ? await home.selectFirstOption(DROPDOWN.SHOWTIME) : '';
  return [movie, cinema, showtime];
}

test.describe('TrangChu', () => {
  test(...tc('TC_TRANGCHU_001', '@smoke'), async ({ home }) => {
    expect.soft(await home.isHeaderDisplayed(), 'Header').toBe(true);
    for (const menu of list('menus')) expect.soft(await home.isMenuDisplayed(menu), `Menu ${menu}`).toBe(true);
    expect.soft(await home.isSearchBarDisplayed(), 'Khu vực tìm kiếm (Phim / Rạp / Ngày giờ chiếu / MUA VÉ NGAY)').toBe(true);
    for (const tab of list('tabs')) expect.soft(await home.isTabDisplayed(tab), `Tab ${tab}`).toBe(true);
    expect.soft(await home.isFooterDisplayed(), 'Footer').toBe(true);
  });

  test(...tc('TC_TRANGCHU_002', '@smoke'), async ({ home }) => {
    expect(await home.isLogoDisplayed(), 'Logo hiển thị').toBe(true);
    expect(await home.isLogoLoaded(), 'Logo tải được (không vỡ ảnh)').toBe(true);
  });

  test(...tc('TC_TRANGCHU_003', '@smoke'), async ({ home, page }) => {
    await step('Pre-condition: mở trang khác', () => page.goto(env.protectedPath, { waitUntil: 'domcontentloaded' }));
    await step('Click Logo', () => home.clickLogo());
    await expect.poll(() => sameUrl(page.url(), env.baseUrl), { message: `URL phải là Trang chủ, thực tế ${page.url()}` }).toBe(true);
    expect(await home.isSearchBarDisplayed(), 'Nội dung Trang chủ hiển thị').toBe(true);
  });

  const menuCases: [string, string, string, string[]][] = [
    ['TC_TRANGCHU_004', 'Lịch Chiếu', '#lichChieu', ['@smoke']],
    ['TC_TRANGCHU_005', 'Cụm Rạp', '#cumRap', ['@smoke']],
    ['TC_TRANGCHU_006', 'Tin Tức', '#tinTuc', []],
    ['TC_TRANGCHU_007', 'Ứng Dụng', '#ungDung', []],
  ];
  for (const [id, menu, section, tags] of menuCases) {
    test(...tc(id, ...tags), async ({ home, page }) => {
      const before = page.url();
      const scrollBefore = await home.scrollY();
      expect(await home.isMenuDisplayed(menu), `Menu "${menu}" hiển thị`).toBe(true);
      await step(`Click "${menu}"`, () => home.clickMenu(menu));
      await step('VP: chuyển trang hoặc cuộn tới khu vực tương ứng', async () => {
        await expect
          .poll(async () => page.url() !== before || (await home.scrollY()) !== scrollBefore || (await home.isSectionInViewport(section)), { timeout: 5_000 })
          .toBe(true);
      });
      await home.expectNoTechnicalError();
    });
  }

  test(...tc('TC_TRANGCHU_008', '@smoke'), async ({ auth, home, page }) => {
    await step('Pre-condition: đăng nhập thành công', () => auth.loginAsValidUser());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect.soft(await home.nav.isLoggedIn(), 'Hiển thị Đăng xuất / tên người dùng').toBe(true);
    expect.soft(await home.nav.loginLink.isVisible(), 'Không hiển thị Đăng Nhập').toBe(false);
    expect.soft(await home.nav.registerLink.isVisible(), 'Không hiển thị Đăng Ký').toBe(false);
  });

  test(...tc('TC_TRANGCHU_009'), async ({ home }) => {
    await home.scrollBy(2500);
    expect(await home.isHeaderDisplayed(), 'Header vẫn khả dụng khi cuộn').toBe(true);
    await home.expectNoTechnicalError();
  });

  test(...tc('TC_TRANGCHU_010'), async ({ home }) => {
    await home.isSearchBarDisplayed();
    const focused = await step('Nhấn Tab 8 lần từ đầu trang', () => home.tabThrough(8));
    expect(new Set(focused).size, `Focus phải đi qua nhiều control, đường đi: ${JSON.stringify(focused)}`).toBeGreaterThanOrEqual(4);
  });

  test(...tc('TC_TRANGCHU_011', '@smoke'), async ({ home, loginPage }) => {
    await step('Click Đăng Nhập', () => home.nav.goToLogin());
    await loginPage.expectFormVisible();
  });

  test(...tc('TC_TRANGCHU_012', '@smoke'), async ({ home, registerPage }) => {
    await step('Click Đăng Ký', () => home.nav.goToRegister());
    await registerPage.expectFormVisible();
  });

  test(...tc('TC_TRANGCHU_013', '@smoke'), async ({ home }) => {
    expect(await home.isSearchBarDisplayed(), 'Khu vực tìm kiếm hiển thị').toBe(true);
    const movie = await home.dropdownText(DROPDOWN.MOVIE);
    const cinema = await home.dropdownText(DROPDOWN.CINEMA);
    const showtime = await home.dropdownText(DROPDOWN.SHOWTIME);
    expect.soft(movie.toLowerCase(), `Dropdown Phim: ${movie}`).toContain('phim');
    expect.soft(cinema.toLowerCase(), `Dropdown Rạp: ${cinema}`).toContain('rạp');
    expect.soft(showtime.toLowerCase(), `Dropdown Ngày giờ chiếu: ${showtime}`).toContain('ngày');
  });

  test(...tc('TC_TRANGCHU_014', '@smoke'), async ({ home }) => {
    expect((await home.optionTexts(DROPDOWN.MOVIE)).length, 'Dropdown Phim phải có danh sách phim').toBeGreaterThan(0);
  });

  test(...tc('TC_TRANGCHU_015'), async ({ home }) => {
    const chosen = await home.selectOption(DROPDOWN.MOVIE, C.movie);
    expect(await home.dropdownText(DROPDOWN.MOVIE)).toBe(chosen);
  });

  test(...tc('TC_TRANGCHU_016', '@smoke'), async ({ home }) => {
    await home.selectOption(DROPDOWN.MOVIE, C.movie);
    expect((await home.optionTexts(DROPDOWN.CINEMA)).length, 'Dropdown Rạp phải có danh sách rạp').toBeGreaterThan(0);
  });

  test(...tc('TC_TRANGCHU_017'), async ({ home }) => {
    await home.selectOption(DROPDOWN.MOVIE, C.movie);
    const chosen = await home.selectOption(DROPDOWN.CINEMA, C.cinema);
    expect(await home.dropdownText(DROPDOWN.CINEMA)).toBe(chosen);
  });

  test(...tc('TC_TRANGCHU_018', '@smoke'), async ({ home }) => {
    await selectCriteria(home, false);
    expect((await home.optionTexts(DROPDOWN.SHOWTIME)).length, 'Dropdown Ngày giờ chiếu phải có suất').toBeGreaterThan(0);
  });

  test(...tc('TC_TRANGCHU_019', '@smoke'), async ({ home, page }) => {
    const chosen = await step('Chọn Phim, Rạp, Ngày giờ chiếu', () => selectCriteria(home, true));
    expect(chosen.every(Boolean)).toBe(true);
    const before = page.url();
    await step('Click MUA VÉ NGAY', () => home.clickSearchButton());
    await expect.poll(() => page.url() !== before, { timeout: 10_000, message: 'Phải chuyển sang màn hình đặt vé' }).toBe(true);
    expect((await home.bodyText()).trim(), 'Màn hình đặt vé không được trắng').not.toBe('');
  });

  const missingCriteria: [string, string, (home: HomePage) => Promise<void>][] = [
    ['TC_TRANGCHU_020', 'thông tin cần chọn', async () => undefined],
    ['TC_TRANGCHU_024', 'phim', async (home) => {
      if (!(await home.isDropdownDisabled(DROPDOWN.CINEMA))) await home.selectFirstOption(DROPDOWN.CINEMA).catch(() => undefined);
    }],
    ['TC_TRANGCHU_025', 'rạp', async (home) => { await home.selectOption(DROPDOWN.MOVIE, C.movie); }],
    ['TC_TRANGCHU_026', 'ngày giờ chiếu', async (home) => { await selectCriteria(home, false); }],
  ];
  for (const [id, missing, prepare] of missingCriteria) {
    test(...tc(id, ...(id === 'TC_TRANGCHU_020' ? ['@smoke'] : [])), async ({ home, page }) => {
      const before = page.url();
      await prepare(home);
      await step('Click MUA VÉ NGAY', () => home.clickSearchButton());
      const notice = await home.waitForNotification(5);
      expect(sameUrl(page.url(), before), 'Phải ở lại Trang chủ').toBe(true);
      expect(notice.trim(), `Phải yêu cầu người dùng chọn ${missing}`).not.toBe('');
    });
  }

  test(...tc('TC_TRANGCHU_021', '@smoke'), async ({ home }) => {
    await selectCriteria(home, false);
    const chosen = await home.selectFirstOption(DROPDOWN.SHOWTIME);
    expect(await home.dropdownText(DROPDOWN.SHOWTIME)).toBe(chosen);
  });

  test(...tc('TC_TRANGCHU_022'), async ({ home }) => {
    await home.selectOption(DROPDOWN.MOVIE, C.movie);
    await home.selectOption(DROPDOWN.CINEMA, C.cinema);
    await step(`Đổi sang phim B "${C.movie2}"`, () => home.selectOption(DROPDOWN.MOVIE, C.movie2));
    const cinema = await home.dropdownText(DROPDOWN.CINEMA);
    if (cinema.toLowerCase() !== 'rạp') {
      const options = await home.optionTexts(DROPDOWN.CINEMA);
      expect(options, `Rạp "${cinema}" của phim A không được giữ lại cho phim B`).toContain(cinema);
    }
  });

  test(...tc('TC_TRANGCHU_091'), async ({ home }) => {
    for (const index of [DROPDOWN.CINEMA, DROPDOWN.SHOWTIME]) {
      const unavailable = await home.isDropdownDisabled(index);
      const options = unavailable ? [] : await home.optionTexts(index);
      expect(unavailable || options.length === 0, `Dropdown #${index} phải không khả dụng (hoặc rỗng) khi chưa chọn phim, options: ${options}`).toBe(true);
    }
  });

  test(...tc('TC_TRANGCHU_092'), async ({ home, page }) => {
    const chosen = await selectCriteria(home, true);
    const before = page.url();
    await home.clickSearchButton();
    await expect.poll(() => page.url() !== before, { timeout: 10_000, message: 'Phải mở màn hình đặt vé' }).toBe(true);
    await home.waitForPageLoad();
    await expect.poll(async () => (await home.bodyText()).toLowerCase().includes(chosen[0].toLowerCase()), { timeout: 10_000 }).toBe(true).catch(() => undefined);
    const body = await home.bodyText();
    expect.soft(body.toLowerCase(), `Màn hình đặt vé phải hiển thị phim "${chosen[0]}"`).toContain(chosen[0].toLowerCase());
    const brand = chosen[1].split(' - ')[0].trim();
    expect.soft(body.toLowerCase(), `Màn hình đặt vé phải hiển thị rạp "${brand}"`).toContain(brand.toLowerCase());
    const time = /\d{1,2}:\d{2}/.exec(chosen[2]);
    if (time) expect.soft(body, `Màn hình đặt vé phải hiển thị suất ${time[0]} (đã chọn "${chosen[2]}")`).toContain(time[0]);
  });

  test(...tc('TC_TRANGCHU_027', '@smoke'), async ({ home }) => {
    const cards = await home.movieCards();
    expect(cards.length, 'Danh sách phim phải có phim').toBeGreaterThan(0);
    for (const card of cards) {
      expect.soft(card.hasPoster, `${card.href}: poster`).toBe(true);
      expect.soft(card.title.trim(), `${card.href}: tên phim`).not.toBe('');
      expect.soft(card.badge.trim(), `${card.href}: nhãn độ tuổi`).not.toBe('');
      expect.soft(card.description.trim(), `${card.href}: mô tả`).not.toBe('');
    }
  });

  test(...tc('TC_TRANGCHU_028'), async ({ home }) => {
    const cards = await home.movieCards();
    expect(cards.length).toBeGreaterThan(0);
    const titles = cards.map((c) => c.title.toLowerCase());
    const duplicates = titles.filter((t, i) => titles.indexOf(t) !== i);
    expect(duplicates, `Phim bị trùng: ${duplicates}`).toEqual([]);
  });

  test(...tc('TC_TRANGCHU_029'), async ({ home }) => {
    expect((await home.movieCards()).length).toBeGreaterThan(0);
    expect(await home.movieImageProblems(), 'Poster lỗi hoặc méo').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_030'), async ({ home }) => {
    const backend = await home.optionTexts(DROPDOWN.MOVIE);
    expect(backend.length, 'Hệ thống phải có danh sách phim').toBeGreaterThan(0);
    const missing = (await home.movieCards()).map((c) => c.title).filter((t) => !backend.some((b) => b.toLowerCase() === t.toLowerCase()));
    expect(missing, `Tên phim trên thẻ không khớp dữ liệu (bị cắt/sai): ${missing} so với ${backend}`).toEqual([]);
  });

  test(...tc('TC_TRANGCHU_031'), async ({ home }) => {
    const allowed = list('ageBadges');
    const cards = await home.movieCards();
    expect(cards.length).toBeGreaterThan(0);
    const invalid = cards.filter((c) => !allowed.includes(c.badge)).map((c) => `${c.title} -> '${c.badge}'`);
    expect(invalid, 'Nhãn độ tuổi không hợp lệ').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_032'), async ({ home, page }) => {
    const cards = await home.movieCards();
    expect(cards.length).toBeGreaterThan(0);
    const expected = cards[0].href;
    await home.clickMovieCard(0);
    await expect.poll(() => page.url().endsWith(expected), { timeout: 10_000, message: `URL phải kết thúc bằng ${expected}, thực tế ${page.url()}` }).toBe(true);
    expect((await home.bodyText()).trim()).not.toBe('');
  });

  test(...tc('TC_TRANGCHU_033'), async ({ home, page }) => {
    const cards = await home.movieCards();
    expect(cards.length, 'Cần ít nhất 2 phim').toBeGreaterThan(1);
    const expected = cards[1].href;
    await home.clickMovieCard(1);
    await expect.poll(() => page.url().endsWith(expected), { timeout: 10_000, message: `URL phải kết thúc bằng ${expected}, thực tế ${page.url()}` }).toBe(true);
  });

  test(...tc('TC_TRANGCHU_034'), async ({ home, page }) => {
    await home.clickMovieBuyButton(0);
    await expect.poll(() => page.url().includes('/detail/'), { timeout: 10_000, message: 'Phải mở trang chi tiết' }).toBe(true);
    const detailUrl = page.url();
    await page.goBack();
    await expect.poll(() => sameUrl(page.url(), env.baseUrl), { timeout: 10_000, message: `Phải quay lại Trang chủ từ ${detailUrl}, thực tế ${page.url()}` }).toBe(true);
    expect(await home.isSearchBarDisplayed(), 'Nội dung Trang chủ hiển thị').toBe(true);
  });

  test(...tc('TC_TRANGCHU_035'), async ({ home }) => {
    const dots = await home.movieIndicatorCount();
    expect(dots, `Carousel phải có nhiều slide, indicator: ${dots}`).toBeGreaterThanOrEqual(2);
    const before = await home.movieListSignature();
    await home.clickMovieIndicator(1);
    await expect.poll(async () => (await home.movieListSignature()) !== before, { timeout: 5_000, message: 'Danh sách phim phải đổi khi chuyển slide' }).toBe(true);
    expect(await home.hasHorizontalScrollbar(), 'Không tràn ngang sau khi trượt').toBe(false);
  });

  test(...tc('TC_TRANGCHU_036'), async ({ home }) => {
    const dots = await home.movieIndicatorCount();
    expect(dots, `Carousel phải có nhiều indicator, thực tế ${dots}`).toBeGreaterThanOrEqual(2);
    const before = await home.activeMovieIndicator();
    await home.clickMovieIndicator(before === 0 ? 1 : 0);
    await expect.poll(async () => (await home.activeMovieIndicator()) !== before, { timeout: 5_000, message: 'Indicator active phải đổi' }).toBe(true);
  });

  test(...tc('TC_TRANGCHU_037'), async ({ home }) => {
    expect((await home.movieCards()).length).toBeGreaterThan(0);
    expect(await home.countMovieDescriptionOverflows(), 'Mô tả không được tràn khung').toBe(0);
  });

  const openBrand = async (home: HomePage): Promise<void> => home.clickCinemaBrandByName(C.cinemaBrand);

  test(...tc('TC_TRANGCHU_039'), async ({ home }) => {
    const brands = await home.cinemaBrandNames();
    expect(brands.length, 'Cụm rạp phải hiển thị').toBeGreaterThan(0);
    expect(brands.some((b) => b.toLowerCase().includes(C.cinemaBrand.toLowerCase())), `Phải có "${C.cinemaBrand}" trong ${brands}`).toBe(true);
    expect(brands.every((b) => b.trim() !== ''), `Mỗi cụm rạp phải có logo/tên: ${brands}`).toBe(true);
  });

  test(...tc('TC_TRANGCHU_040'), async ({ home }) => {
    await openBrand(home);
    expect.soft((await home.cinemaBranches()).length, 'Chi nhánh của cụm rạp').toBeGreaterThan(0);
    expect.soft((await home.showtimeMovies()).length, 'Phim và suất chiếu của cụm rạp').toBeGreaterThan(0);
  });

  test(...tc('TC_TRANGCHU_041'), async ({ home }) => {
    await openBrand(home);
    const showtimes = await home.showtimes();
    expect(showtimes.length, 'Suất chiếu phải hiển thị').toBeGreaterThan(0);
    const invalid = showtimes.map((s) => s[0]).filter((t) => !/^\d{2}-\d{2}-\d{4}\s*[~-]\s*\d{2}:\d{2}$/.test(t));
    expect(invalid, 'Suất chiếu không đúng định dạng dd-MM-yyyy ~ HH:mm').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_042'), async ({ home, page }) => {
    await openBrand(home);
    const expected = (await home.showtimes())[0][1];
    await step(`Click suất chiếu ${expected}`, () => home.clickFirstShowtime());
    await expect.poll(() => page.url().endsWith(expected), { timeout: 10_000, message: `URL phải kết thúc bằng ${expected}, thực tế ${page.url()}` }).toBe(true);
    expect((await home.bodyText()).trim()).not.toBe('');
  });

  test(...tc('TC_TRANGCHU_043'), async ({ home }) => {
    await openBrand(home);
    expect((await home.showtimeMovies()).length, 'Phim phải hiển thị trong lịch chiếu').toBeGreaterThan(0);
    expect(await home.showtimePosterProblems(), 'Poster trong lịch chiếu lỗi hoặc méo').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_044'), async ({ home }) => {
    await openBrand(home);
    const movies = await home.showtimeMovies();
    expect(movies.length).toBeGreaterThan(0);
    expect(movies.filter((m) => m[0].trim() === ''), 'Phim không có tên').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_045'), async ({ home, page }) => {
    await openBrand(home);
    await home.clickFirstShowtime();
    await expect.poll(() => page.url().includes('/purchase/'), { timeout: 10_000, message: `Phải mở /purchase/<id>, thực tế ${page.url()}` }).toBe(true);
  });

  test(...tc('TC_TRANGCHU_047'), async ({ home }) => {
    await openBrand(home);
    const rows = await home.showtimesPerMovie();
    expect(rows.length).toBeGreaterThan(0);
    const duplicates: string[] = [];
    for (const [title, ...times] of rows) times.forEach((t, i) => { if (times.indexOf(t) !== i) duplicates.push(`${title} -> ${t}`); });
    expect(duplicates, 'Suất chiếu bị trùng').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_048'), async ({ home }) => {
    await openBrand(home);
    const [scrollTop, pageBefore, pageAfter, scrollable] = await home.scrollShowtimeArea();
    expect(scrollable, 'Khu vực lịch chiếu phải cuộn được').toBe(1);
    expect(scrollTop, 'Khu vực phải cuộn').toBeGreaterThan(0);
    expect(pageAfter, 'Trang chính không được cuộn theo').toBe(pageBefore);
    expect(await home.hasHorizontalScrollbar()).toBe(false);
  });

  test(...tc('TC_TRANGCHU_095'), async ({ home }) => {
    const brands = await home.cinemaBrandNames();
    expect(brands.length, `Cần ít nhất 3 cụm rạp, thực tế ${brands}`).toBeGreaterThanOrEqual(3);
    await home.clickCinemaBrand(0);
    const first = await home.cinemaBranches();
    let previous = first;
    for (const index of [1, 2]) {
      await home.clickCinemaBrand(index);
      const current = await home.cinemaBranches();
      expect.soft(current.length, `Cụm #${index} phải có chi nhánh`).toBeGreaterThan(0);
      for (const branch of current) expect.soft(previous.some((p) => p[0] === branch[0] && p[1] === branch[1]), `Cụm #${index} còn dữ liệu cụm trước: ${branch}`).toBe(false);
      previous = current;
    }
    await home.clickCinemaBrand(0);
    expect.soft(await home.cinemaBranches(), 'Quay lại cụm đầu phải hiển thị đúng dữ liệu ban đầu').toEqual(first);
  });

  test(...tc('TC_TRANGCHU_096'), async ({ home }) => {
    await openBrand(home);
    const branches = await home.cinemaBranches();
    expect(branches.length, 'Chi nhánh phải hiển thị').toBeGreaterThan(0);
    const problems = branches.filter(([name, address]) => !name.trim() || !address.trim() || name.includes('undefined') || address.includes('undefined'));
    expect(problems, 'Chi nhánh thiếu tên/địa chỉ').toEqual([]);
    expect(await home.hasHorizontalScrollbar(), 'Địa chỉ dài phải xuống dòng, không vỡ bố cục').toBe(false);
  });

  test(...tc('TC_TRANGCHU_093'), async ({ home, loginPage, page }) => {
    await openBrand(home);
    await home.clickFirstShowtime();
    await expect.poll(async () => page.url().includes('/purchase/') || (await loginPage.isFormVisible()), { timeout: 10_000, message: 'Phải mở màn hình đặt vé hoặc đăng nhập' }).toBe(true);
    expect((await home.bodyText()).trim()).not.toBe('');
  });

  const tabs: [string, string, string][] = [
    ['TC_TRANGCHU_050', 'Điện Ảnh 24h', 'content'],
    ['TC_TRANGCHU_051', 'Review', 'content'],
    ['TC_TRANGCHU_052', 'Khuyến mãi', 'content'],
  ];
  for (const [id, tab] of tabs) {
    test(...tc(id), async ({ home }) => {
      await home.openTab(tab);
      expect.soft(await home.isTabActive(tab), `Tab "${tab}" phải active`).toBe(true);
      const [images, chars] = await home.newsPanelSize();
      expect.soft(images > 0 || chars > 20, `Tab "${tab}" phải có nội dung, ảnh=${images}, ký tự=${chars}`).toBe(true);
    });
  }

  test(...tc('TC_TRANGCHU_053'), async ({ home, page }) => {
    const heightBefore = await home.scrollHeight();
    const urlBefore = page.url();
    await home.clickByText(C.moreButton);
    await expect.poll(async () => page.url() !== urlBefore || (await home.scrollHeight()) > heightBefore, { timeout: 8_000, message: 'XEM THÊM phải hiện thêm nội dung hoặc chuyển trang' }).toBe(true);
  });

  const posterTabs: [string, string][] = [['TC_TRANGCHU_054', 'Điện Ảnh 24h'], ['TC_TRANGCHU_055', 'Review'], ['TC_TRANGCHU_056', 'Khuyến mãi']];
  for (const [id, tab] of posterTabs) {
    test(...tc(id), async ({ home }) => {
      await home.openTab(tab);
      const [images] = await home.newsPanelSize();
      expect(images, `Tab "${tab}" phải có ít nhất một poster/ảnh`).toBeGreaterThan(0);
      expect(await home.newsImageProblems(), 'Poster lỗi hoặc méo').toEqual([]);
    });
  }

  test(...tc('TC_TRANGCHU_057'), async ({ home }) => {
    const tabNames = list('tabs');
    for (let round = 1; round <= 2; round++) {
      for (const tab of tabNames) {
        await home.openTab(tab);
        expect.soft(await home.isTabActive(tab), `Vòng ${round}: tab "${tab}" phải active`).toBe(true);
        for (const other of tabNames.filter((t) => t !== tab)) expect.soft(await home.isTabActive(other), `Vòng ${round}: tab "${other}" không được active khi "${tab}" đang mở`).toBe(false);
        const [images, chars] = await home.newsPanelSize();
        expect.soft(images > 0 || chars > 20, `Vòng ${round}: nội dung "${tab}" phải hiển thị`).toBe(true);
      }
    }
  });

  const contentTabs: [string, string][] = [['TC_TRANGCHU_058', 'Điện Ảnh 24h'], ['TC_TRANGCHU_059', 'Review'], ['TC_TRANGCHU_060', 'Khuyến mãi']];
  for (const [id, tab] of contentTabs) {
    test(...tc(id), async ({ home }) => {
      await home.openTab(tab);
      const [images, chars] = await home.newsPanelSize();
      expect(images > 0 && chars > 20, `Tab "${tab}" phải có dữ liệu (ảnh=${images}, ký tự=${chars})`).toBe(true);
      await home.expectNoTechnicalError();
    });
  }

  const clickTabs: [string, string][] = [['TC_TRANGCHU_061', 'Điện Ảnh 24h'], ['TC_TRANGCHU_062', 'Review'], ['TC_TRANGCHU_063', 'Khuyến mãi']];
  for (const [id, tab] of clickTabs) {
    test(...tc(id), async ({ home, page }) => {
      await home.openTab(tab);
      const [images] = await home.newsPanelSize();
      expect(images, `Tab "${tab}" không có mục để click`).toBeGreaterThan(0);
      const urlBefore = page.url();
      const pagesBefore = page.context().pages().length;
      await home.clickFirstNewsItem();
      expect(await home.waitOpened(urlBefore, pagesBefore), 'Click một mục phải mở trang chi tiết').not.toBeNull();
    });
  }

  test(...tc('TC_TRANGCHU_065'), async ({ home, page }) => {
    const urlBefore = page.url();
    const pagesBefore = page.context().pages().length;
    await home.clickByText(C.appButton);
    expect(await home.waitOpened(urlBefore, pagesBefore), 'Nút tải app phải mở link tải').not.toBeNull();
  });

  test(...tc('TC_TRANGCHU_067'), async ({ home }) => {
    const text = await home.appSectionText();
    expect(text.trim(), 'Nội dung quảng bá app phải hiển thị').not.toBe('');
    for (const typo of C.typos.split(',')) expect(text.toLowerCase(), `Lỗi chính tả "${typo}"`).not.toContain(typo.trim().toLowerCase());
  });

  test(...tc('TC_TRANGCHU_068'), async ({ home }) => {
    expect(await home.appImageProblems(), 'Ảnh khu vực app lỗi hoặc méo').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_069'), async ({ home }) => {
    const links = (await home.appStoreLinks()).join(' ').toLowerCase();
    expect.soft(links, 'Phải có link iOS (App Store)').toContain('apps.apple.com');
    expect.soft(links, 'Phải có link Android (Google Play)').toContain('play.google.com');
  });

  test(...tc('TC_TRANGCHU_070'), async ({ home }) => {
    expect.soft(await home.isFooterDisplayed(), 'Footer hiển thị').toBe(true);
    const text = await home.footerText();
    expect.soft(text.toUpperCase(), 'Footer có thông tin TIX').toContain('TIX');
    expect.soft(text.length, 'Footer có các nhóm thông tin').toBeGreaterThan(100);
    expect.soft((await home.footerLinks()).length, 'Footer có link').toBeGreaterThanOrEqual(5);
  });

  test(...tc('TC_TRANGCHU_071'), async ({ home }) => {
    const links = (await home.footerLinks()).join(' ').toLowerCase();
    expect.soft(links, 'Phải có link Facebook trong Footer').toContain('facebook.com');
    expect.soft(links, 'Phải có link Zalo trong Footer').toContain('zalo');
  });

  test(...tc('TC_TRANGCHU_072'), async ({ home }) => {
    const text = (await home.footerText()).toLowerCase();
    for (const item of ['TIX', 'FAQ', 'Brand Guidelines', 'Thỏa thuận sử dụng', 'Chính sách bảo mật']) expect.soft(text, `Footer phải có "${item}"`).toContain(item.toLowerCase());
  });

  const footerLinkCases: [string, string][] = [['TC_TRANGCHU_073', C.terms], ['TC_TRANGCHU_074', C.privacy]];
  for (const [id, label] of footerLinkCases) {
    test(...tc(id), async ({ home, page }) => {
      const urlBefore = page.url();
      const pagesBefore = page.context().pages().length;
      await home.clickFooterText(label);
      const opened = await home.waitOpened(urlBefore, pagesBefore);
      expect(opened, `Link "${label}" phải mở một trang (hiện chưa có href)`).not.toBeNull();
      const body = (await opened!.locator('body').innerText()).toLowerCase();
      expect(body.trim(), 'Trang không được trắng').not.toBe('');
      expect(body, 'Trang không được là 404').not.toContain('404');
    });
  }

  test(...tc('TC_TRANGCHU_075'), async ({ home }) => {
    const links = await home.partnerLinks();
    expect(links.length, `Logo đối tác phải hiển thị, tìm thấy ${links.length}`).toBeGreaterThanOrEqual(10);
    expect(await home.footerImageProblems("footer a[href^='http']"), 'Logo đối tác lỗi hoặc méo').toEqual([]);
  });

  test(...tc('TC_TRANGCHU_076'), async ({ home, page }) => {
    const links = await home.partnerLinks();
    expect(links.length, 'Logo đối tác phải hiển thị').toBeGreaterThan(0);
    const expectedHost = new URL(links[0]).hostname.replace(/^www\./, '');
    const urlBefore = page.url();
    const pagesBefore = page.context().pages().length;
    await home.clickPartnerLogo(0);
    const opened: Page | null = await home.waitOpened(urlBefore, pagesBefore);
    expect(opened, 'Click logo đối tác phải mở trang đối tác').not.toBeNull();
    await expect.poll(() => opened!.url(), { message: `URL phải chứa ${expectedHost}` }).toContain(expectedHost);
  });

  test(...tc('TC_TRANGCHU_078'), async ({ home }) => {
    const text = (await home.footerText()).toLowerCase();
    for (const item of ['công ty cổ phần zion', 'địa chỉ', 'giấy chứng nhận đăng ký kinh doanh', 'hotline']) expect.soft(text, `Footer phải có "${item}"`).toContain(item);
  });

  test(...tc('TC_TRANGCHU_079'), async ({ home }) => {
    await home.isSearchBarDisplayed();
    await home.scrollToTop();
    let previous = -1;
    let steps = 0;
    while (steps < 60) {
      await home.scrollBy(500);
      const y = await home.scrollY();
      expect.soft(await home.hasHorizontalScrollbar(), `Không có thanh cuộn ngang tại scrollY=${y}`).toBe(false);
      if (y === previous) break;
      previous = y;
      steps++;
    }
    expect(previous, 'Trang phải cuộn được').toBeGreaterThan(0);
  });

  test(...tc('TC_TRANGCHU_085'), async ({ home, page }) => {
    await home.isSearchBarDisplayed();
    const imagesBefore = await home.imageCount();
    await page.reload();
    await home.waitForPageLoad();
    expect.soft(await home.isHeaderDisplayed(), 'Header').toBe(true);
    expect.soft(await home.isSearchBarDisplayed(), 'Khu vực tìm kiếm').toBe(true);
    const imagesAfter = await home.imageCount();
    expect.soft(Math.abs(imagesAfter - imagesBefore), `Nội dung không được trùng/thiếu: ảnh trước ${imagesBefore}, sau ${imagesAfter}`).toBeLessThanOrEqual(3);
  });
});
