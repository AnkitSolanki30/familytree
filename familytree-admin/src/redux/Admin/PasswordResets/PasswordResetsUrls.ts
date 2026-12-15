export const PasswordResetsUrls = {
  list: "/admin/password-resets",
  setTempPassword: (id: string) => `/admin/password-resets/${id}/temp-password`,
  dismiss: (id: string) => `/admin/password-resets/${id}/dismiss`,
};
