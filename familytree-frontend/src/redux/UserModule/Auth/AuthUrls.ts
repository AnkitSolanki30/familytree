export const AuthUrls = {
  requestOtp: "/auth/otp/request",
  verifyOtp: "/auth/otp/verify",
  register: "/auth/register",
  verifyEmail: (token: string) => `/auth/verify-email?token=${encodeURIComponent(token)}`,
  resendVerification: "/auth/resend-verification",
  login: "/auth/login",
  forgotPassword: "/auth/forgot-password",
  resetPassword: "/auth/reset-password",
  google: "/auth/google",
};
