export const AccessRequestsUrls = {
  list: "/admin/access-requests",
  approve: (id: string) => `/admin/access-requests/${id}/approve`,
  reject: (id: string) => `/admin/access-requests/${id}/reject`,
};
