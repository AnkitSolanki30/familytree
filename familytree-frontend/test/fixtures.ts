export const ME = "64a000000000000000000001";
export const DAD = "64a000000000000000000002";
export const MOM = "64a000000000000000000003";
export const WIFE = "64a000000000000000000004";
export const SON = "64a000000000000000000005";
export const GURU = "64a000000000000000000006";

const card = (id: string, name: string, gender: string, relationToMe: string, extra: Record<string, any> = {}) => ({
  _id: id,
  name,
  initials: name
    .split(" ")
    .map((x) => x[0])
    .join(""),
  gender,
  years: "",
  isLiving: true,
  relationToMe,
  ...extra,
});

export const profileOfMe = {
  person: {
    _id: ME,
    firstName: "Arjun",
    middleName: "",
    lastName: "Sharma",
    name: "Arjun Sharma",
    initials: "AS",
    gender: "male",
    isLiving: true,
    years: "b. 1992",
    birth: { date: { year: 1992, month: 3, day: 15, accuracy: "exact" }, place: "Jaipur" },
    death: { date: null, place: "", finalRestPlace: "" },
    gotra: "Bharadwaj",
    regionalName: "",
    nickname: "",
  },
  relationToMe: "You",
  isMe: true,
  generation: 2,
  age: { years: 34, approximate: false, atDeath: false },
  family: {
    parents: [card(DAD, "Suresh Sharma", "male", "Father", { linkId: "l1", type: "biological" }), card(MOM, "Anita Sharma", "female", "Mother", { linkId: "l2", type: "biological" })],
    partners: [card(WIFE, "Priya Sharma", "female", "Wife", { partnershipId: "p1", status: "married", start: { date: { year: 2018 } } })],
    children: [card(SON, "Aarav Sharma", "male", "Son", { linkId: "l3", type: "biological", otherParentId: WIFE })],
    siblings: [],
  },
  lifeEvents: [{ _id: "e1", type: "education", title: "Graduated", date: { year: 2014, accuracy: "about" }, place: "Delhi", description: "" }],
  timeline: [
    { kind: "birth", title: "Born", place: "Jaipur", dateText: "15 Mar 1992" },
    { kind: "lifeEvent", title: "Graduated", refId: "e1", dateText: "about 2014", place: "Delhi" },
    { kind: "partnership", title: "Married Priya Sharma", dateText: "2018" },
    { kind: "childBirth", title: "Aarav Sharma was born", dateText: "2021" },
  ],
  counts: { children: 1, grandchildren: 0 },
  completeness: 80,
  lastEdited: { by: "Arjun Sharma", at: "2026-12-01T10:00:00.000Z" },
  warnings: [],
};

export const treeViewData = {
  focusId: ME,
  mode: "family",
  generations: 2,
  totalGenerations: 2,
  roots: [DAD],
  nodes: [
    { _id: DAD, name: "Suresh Sharma", firstName: "Suresh", initials: "SS", years: "b. 1965", gender: "male", isLiving: true, isSelf: false, isPlaceholder: false, generation: 1 },
    { _id: MOM, name: "Anita Sharma", firstName: "Anita", initials: "AS", years: "", gender: "female", isLiving: true, isSelf: false, isPlaceholder: false, generation: 1 },
    { _id: ME, name: "Arjun Sharma", firstName: "Arjun", initials: "AS", years: "b. 1992", gender: "male", isLiving: true, isSelf: true, isPlaceholder: false, generation: 2 },
  ],
  parentChild: [
    { _id: "l1", parent: DAD, child: ME, type: "biological" },
    { _id: "l2", parent: MOM, child: ME, type: "biological" },
  ],
  partnerships: [{ _id: "p0", partners: [DAD, MOM], status: "married", order: 0 }],
  unconnected: [{ _id: GURU, name: "Guru Ji", years: "" }],
  total: 4,
};
