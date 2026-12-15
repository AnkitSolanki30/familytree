export const AuthUrls = {
  requestOtp: "/auth/otp/request",
  verifyOtp: "/auth/otp/verify",
  accessRequest: "/auth/access-request",
  changePassword: "/auth/change-password",
  verifyEmail: (token: string) => `/auth/verify-email?token=${encodeURIComponent(token)}`,
  resendVerification: "/auth/resend-verification",
  login: "/auth/login",
  passwordHelp: "/auth/password-help",
  // Emailed reset link: not used by the app for now (an admin sets a temporary password instead).
  forgotPassword: "/auth/forgot-password",
  resetPassword: "/auth/reset-password",
  google: "/auth/google",
};
