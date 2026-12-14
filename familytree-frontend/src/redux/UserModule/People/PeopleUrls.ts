export const PeopleUrls = {
  people: "/people",
  person: (id: string) => `/people/${id}`,
  search: "/people/search",
  options: "/people/options",
  suggestions: "/people/suggestions",
  bin: "/people/bin",
  restore: (id: string) => `/people/${id}/restore`,
  childrenOrder: (id: string) => `/people/${id}/children-order`,
  relation: (id: string) => `/people/${id}/relation`,
  events: (id: string) => `/people/${id}/events`,
  lifeEvent: (id: string) => `/life-events/${id}`,
};
