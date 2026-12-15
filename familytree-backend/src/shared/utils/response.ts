import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Error helpers. Every error response has the shape { error, message }.
 * Services throw these; never build HttpException by hand.
 */
const build = (status: HttpStatus, error: string, message: string) =>
  new HttpException({ error, message }, status);

export const sendBadRequest = (message: string) => {
  throw build(HttpStatus.BAD_REQUEST, 'Bad Request', message);
};

export const sendUnauthorized = (message: string) => {
  throw build(HttpStatus.UNAUTHORIZED, 'Unauthorized', message);
};

export const sendForbidden = (message: string) => {
  throw build(HttpStatus.FORBIDDEN, 'Forbidden', message);
};

/** 403 with its own error code, so apps can send the user to "choose your password". */
export const PASSWORD_CHANGE_REQUIRED = 'Password Change Required';
export const sendPasswordChangeRequired = (message: string) => {
  throw build(HttpStatus.FORBIDDEN, PASSWORD_CHANGE_REQUIRED, message);
};

/** 403 with its own error code, so apps can sign a blocked person out. */
export const ACCOUNT_BLOCKED = 'Account Blocked';
export const sendAccountBlocked = (message: string) => {
  throw build(HttpStatus.FORBIDDEN, ACCOUNT_BLOCKED, message);
};

export const sendNotFound = (message: string) => {
  throw build(HttpStatus.NOT_FOUND, 'Not Found', message);
};

export const sendError = (message: string) => {
  throw build(HttpStatus.NOT_ACCEPTABLE, 'Not Acceptable', message);
};

export const sendConflict = (message: string) => {
  throw build(HttpStatus.CONFLICT, 'Conflict', message);
};

export const sendTooManyRequests = (message: string) => {
  throw build(HttpStatus.TOO_MANY_REQUESTS, 'Too Many Requests', message);
};

export const sendSystemError = (message: string) => {
  throw build(HttpStatus.INTERNAL_SERVER_ERROR, 'Internal Server Error', message);
};
