/**
 * Tree roles and their permission strings.
 * Keep IN SYNC with familytree-frontend/src/constants/RolesPermission.ts.
 * Format: '<module>.<action>'.
 */
export const TREE_ROLES = {
  OWNER: 'OWNER',
  EDITOR: 'EDITOR',
  CONTRIBUTOR: 'CONTRIBUTOR',
  VIEWER: 'VIEWER',
} as const;

export type TreeRole = (typeof TREE_ROLES)[keyof typeof TREE_ROLES];

export const PERMISSIONS = {
  TREE_VIEW: 'tree.view',
  TREE_EDIT: 'tree.edit',
  TREE_DELETE: 'tree.delete',
  PEOPLE_VIEW: 'people.view',
  PEOPLE_CREATE: 'people.create',
  PEOPLE_EDIT: 'people.edit',
  PEOPLE_DELETE: 'people.delete',
  MEDIA_VIEW: 'media.view',
  MEDIA_CREATE: 'media.create',
  MEDIA_EDIT_ANY: 'media.editAny',
  MEMBERS_VIEW: 'members.view',
  MEMBERS_INVITE: 'members.invite',
  MEMBERS_MANAGE: 'members.manage',
  ACTIVITY_VIEW: 'activity.view',
  ACTIVITY_UNDO: 'activity.undo',
  SUGGESTIONS_REVIEW: 'suggestions.review',
  HINTS_RESOLVE: 'hints.resolve',
  IO_IMPORT: 'io.import',
  IO_EXPORT: 'io.export',
  PRIVACY_MANAGE: 'privacy.manage',
  BILLING_MANAGE: 'billing.manage',
} as const;

const P = PERMISSIONS;

const VIEWER = [P.TREE_VIEW, P.PEOPLE_VIEW, P.MEDIA_VIEW, P.MEMBERS_VIEW, P.ACTIVITY_VIEW];
const CONTRIBUTOR = [...VIEWER, P.MEDIA_CREATE];
const EDITOR = [
  ...CONTRIBUTOR,
  P.PEOPLE_CREATE,
  P.PEOPLE_EDIT,
  P.PEOPLE_DELETE,
  P.MEDIA_EDIT_ANY,
  P.MEMBERS_INVITE,
  P.ACTIVITY_UNDO,
  P.SUGGESTIONS_REVIEW,
  P.HINTS_RESOLVE,
  P.IO_IMPORT,
  P.IO_EXPORT,
];
const OWNER = [...EDITOR, P.TREE_EDIT, P.TREE_DELETE, P.MEMBERS_MANAGE, P.PRIVACY_MANAGE, P.BILLING_MANAGE];

export const ROLE_PERMISSIONS: Record<TreeRole, string[]> = {
  OWNER,
  EDITOR,
  CONTRIBUTOR,
  VIEWER,
};

export function permissionsForRole(role: TreeRole): string[] {
  return ROLE_PERMISSIONS[role] || [];
}
