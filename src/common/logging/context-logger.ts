import { Logger } from '@nestjs/common';
import { getRequestId } from './request-context';

export class ContextLogger {
  private readonly logger: Logger;

  constructor(context: string) {
    this.logger = new Logger(context);
  }

  private fmt(message: string): string {
    return `[${getRequestId()}] ${message}`;
  }

  log(message: string): void {
    this.logger.log(this.fmt(message));
  }

  warn(message: string): void {
    this.logger.warn(this.fmt(message));
  }

  error(message: string, trace?: string): void {
    this.logger.error(this.fmt(message), trace);
  }

  debug(message: string): void {
    this.logger.debug(this.fmt(message));
  }
}
