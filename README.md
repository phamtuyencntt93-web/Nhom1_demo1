# Nhom1_demo1 – Playwright + TypeScript Automation

Bộ kiểm thử tự động cho https://demo1.cybersoft.edu.vn/ theo mô hình Page Object Model.
402 test thuộc 7 chức năng: Đăng ký, Đăng nhập, Đăng xuất, Trang chủ, Chi tiết phim, Mua vé, Tài khoản.
Danh sách test case và file chứa test: `TRACEABILITY.csv`.

## Yêu cầu

- Node.js 18 trở lên (khuyến nghị 22)
- Git

## Cài đặt

```bash
npm install
npx playwright install chromium firefox
```

## Cấu hình

Tạo file `.env` từ `.env.example`. Không có `.env` thì dùng giá trị mặc định.

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `BASE_URL` | Địa chỉ website | https://demo1.cybersoft.edu.vn |
| `HEADLESS` | Chạy ẩn trình duyệt | true |
| `WORKERS` | Số luồng chạy song song | 3 |
| `RETRIES` | Số lần chạy lại khi fail | 0 |
| `TIMEOUT_*` | Thời gian chờ (ms): TEST, EXPECT, ACTION, NAVIGATION, NOTIFICATION | 90000, 10000, 10000, 60000, 10000 |
| `VALID_ACCOUNT`, `VALID_PASSWORD` | Tài khoản dùng chung (mặc định lấy từ `data/users.json`) | tuyen123456 / 123456 |
| `PROTECTED_PATH` | Trang đặt vé mặc định | purchase/43997 |
| `BOOKING_ENABLED` | Cho phép test tạo vé thật | false |
| `DESTRUCTIVE_ENABLED` | Cho phép test đổi mật khẩu, thử nâng quyền (chạy trên tài khoản mới tạo) | false |

## Chạy test

```bash
npm test                                   # toàn bộ, Chrome
npm run test:smoke                         # nhóm @smoke
npm run test:register                      # test:login, test:logout, test:home,
                                           # test:detail, test:purchase, test:account
npx playwright test -g "TC_DANGKY_001"     # một test theo ID
npx playwright test --project=firefox      # trình duyệt khác (chromium, firefox, msedge)
npm run test:headed                        # xem trình duyệt chạy
npm run typecheck                          # kiểm tra kiểu TypeScript
```

Tag: `@register @login @logout @trangchu @detail @purchase @account`, `@high @medium @low`, `@smoke`.
Lọc theo tag: `npx playwright test --grep @smoke`.

## Báo cáo

```bash
npm run report:html     # HTML Report (reports/html)
npm run report:allure   # Allure Report (reports/allure-results)
```

Test fail tự lưu ảnh chụp, trace và video trong `test-results/`. Log từng bước: `logs/automation.log`.

## Cấu trúc

```
config/env.ts            đọc cấu hình từ .env
data/                    dữ liệu test (JSON), key là Test Case ID
src/utils/               logger, sinh và đọc dữ liệu, theo dõi mạng
src/components/          popup thông báo, header
src/pages/               Page Object cho từng màn hình
src/actions/             nghiệp vụ dùng làm điều kiện đầu: đăng ký, đăng nhập, đăng xuất, đặt vé
src/fixtures/base.test.ts  fixture, hook setup/teardown, log
tests/                   các file kịch bản *.spec.ts
```

## Lưu ý

- Test đặt vé tạo vé thật và làm giảm số ghế của suất chiếu nên mặc định bị bỏ qua. Đặt `BOOKING_ENABLED=true` để chạy.
- Test đổi mật khẩu và thử nâng quyền mặc định bị bỏ qua. Đặt `DESTRUCTIVE_ENABLED=true` để chạy.
- Nếu suất chiếu ở `PROTECTED_PATH` hết ghế, test tự tìm suất khác còn ghế.
- Một số test đỏ khi website chưa đáp ứng yêu cầu trong Excel; đó là lỗi của website, không phải của framework.
"# Nhom1_demo1" 
