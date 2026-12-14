// Keep IN SYNC with familytree-backend/src/fixtures/permissions.ts (same strings).
export const TREE_ROLES = {
  OWNER: "OWNER",
  EDITOR: "EDITOR",
  CONTRIBUTOR: "CONTRIBUTOR",
  VIEWER: "VIEWER",
} as const;

export const TREE_VIEW = "tree.view";
export const TREE_EDIT = "tree.edit";
export const TREE_DELETE = "tree.delete";
export const PEOPLE_VIEW = "people.view";
export const PEOPLE_CREATE = "people.create";
export const PEOPLE_EDIT = "people.edit";
export const PEOPLE_DELETE = "people.delete";
export const MEDIA_VIEW = "media.view";
export const MEDIA_CREATE = "media.create";
export const MEDIA_EDIT_ANY = "media.editAny";
export const MEMBERS_VIEW = "members.view";
export const MEMBERS_INVITE = "members.invite";
export const MEMBERS_MANAGE = "members.manage";
export const ACTIVITY_VIEW = "activity.view";
export const ACTIVITY_UNDO = "activity.undo";
export const SUGGESTIONS_REVIEW = "suggestions.review";
export const HINTS_RESOLVE = "hints.resolve";
export const IO_IMPORT = "io.import";
export const IO_EXPORT = "io.export";
export const PRIVACY_MANAGE = "privacy.manage";
export const BILLING_MANAGE = "billing.manage";
