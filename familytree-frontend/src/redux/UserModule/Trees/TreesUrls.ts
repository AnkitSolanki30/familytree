export const TreesUrls = {
  trees: "/trees",
  deletedTrees: "/trees?deleted=true",
  current: "/trees/current",
  homePerson: "/trees/current/home-person",
  myHomePerson: "/trees/current/my-home-person",
  leave: "/trees/current/leave",
  transfer: "/trees/current/transfer",
  members: "/trees/current/members",
  member: (id: string) => `/trees/current/members/${id}`,
  restore: (id: string) => `/trees/${id}/restore`,
};
