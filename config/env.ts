import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const num = (value: string | undefined, fallback: number): number =>
  value !== undefined && value.trim() !== '' && !Number.isNaN(Number(value)) ? Number(value) : fallback;
const bool = (value: string | undefined, fallback: boolean): boolean =>
  value === undefined || value.trim() === '' ? fallback : value.toLowerCase() === 'true';

export const env = {
  baseUrl: (process.env.BASE_URL ?? 'https://demo1.cybersoft.edu.vn').replace(/\/$/, ''),
  headless: bool(process.env.HEADLESS, true),
  workers: num(process.env.WORKERS, 3),
  retries: num(process.env.RETRIES, process.env.CI ? 1 : 0),
  protectedPath: process.env.PROTECTED_PATH ?? 'purchase/43997',
  destructiveEnabled: bool(process.env.DESTRUCTIVE_ENABLED, false),
  bookingEnabled: bool(process.env.BOOKING_ENABLED, false),
  validAccount: process.env.VALID_ACCOUNT?.trim() || undefined,
  validPassword: process.env.VALID_PASSWORD?.trim() || undefined,
  timeouts: {
    test: num(process.env.TIMEOUT_TEST, 90_000),
    expect: num(process.env.TIMEOUT_EXPECT, 10_000),
    action: num(process.env.TIMEOUT_ACTION, 10_000),
    navigation: num(process.env.TIMEOUT_NAVIGATION, 60_000),
    notification: num(process.env.TIMEOUT_NOTIFICATION, 10_000),
  },
} as const;
