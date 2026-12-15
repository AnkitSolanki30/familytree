export const UsersUrls = {
  list: "/admin/users",
  details: (id: string) => `/admin/users/${id}`,
  signOut: (id: string) => `/admin/users/${id}/sign-out`,
  tempPassword: (id: string) => `/admin/users/${id}/temp-password`,
  block: (id: string) => `/admin/users/${id}/block`,
  unblock: (id: string) => `/admin/users/${id}/unblock`,
};
