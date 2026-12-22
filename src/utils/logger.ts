import * as path from 'path';
import { createLogger, format, transports } from 'winston';

const line = format.printf(({ timestamp, level, message, workerId }) => `${timestamp} [${level.toUpperCase()}] [w${workerId}] ${message}`);

export const logger = createLogger({
  level: process.env.LOG_LEVEL ?? 'info',
  defaultMeta: { workerId: process.env.TEST_WORKER_INDEX ?? '0' },
  format: format.combine(format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }), line),
  transports: [
    new transports.Console(),
    new transports.File({ filename: path.resolve(__dirname, '..', '..', 'logs', 'automation.log') }),
  ],
});
