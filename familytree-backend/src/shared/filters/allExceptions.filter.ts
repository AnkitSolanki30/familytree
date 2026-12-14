import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import messages from '../utils/messages';

/** Makes every error response { error, message } and reports unexpected errors to Sentry. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body: any = exception.getResponse();
      const message = Array.isArray(body?.message) ? body.message[0] : body?.message || exception.message;
      return res.status(status).json({ error: body?.error || HttpStatus[status], message });
    }
    if ((exception as any)?.name === 'CastError') {
      return res.status(HttpStatus.BAD_REQUEST).json({ error: 'Bad Request', message: messages.common.invalid_id });
    }
    Sentry.captureException(exception);
    // eslint-disable-next-line no-console
    console.error('Unhandled error', exception);
    return res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ error: 'Internal Server Error', message: messages.common.something_went_wrong });
  }
}
