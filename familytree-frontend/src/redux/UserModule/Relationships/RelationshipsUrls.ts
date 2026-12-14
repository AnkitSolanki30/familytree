export const RelationshipsUrls = {
  parentChild: "/relationships/parent-child",
  parentChildOne: (id: string) => `/relationships/parent-child/${id}`,
  partnerships: "/relationships/partnerships",
  friends: "/relationships/friends",
  friendship: (id: string) => `/relationships/friends/${id}`,
  partnership: (id: string) => `/relationships/partnerships/${id}`,
};
