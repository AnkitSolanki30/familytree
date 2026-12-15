export const AdminsUrls = {
  list: "/admin/admins",
  add: "/admin/admins",
  role: (id: string) => `/admin/admins/${id}/role`,
  remove: (id: string) => `/admin/admins/${id}`,
};
