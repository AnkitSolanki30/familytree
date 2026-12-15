export const ROLE_LABELS: Record<string, string> = { super_admin: "Super admin", support: "Support" };

export const TREE_ROLE_LABELS: Record<string, string> = { OWNER: "Owner", EDITOR: "Editor", CONTRIBUTOR: "Contributor", VIEWER: "Viewer" };

export const PROVIDER_LABELS: Record<string, string> = { email: "Email", google: "Google", phone: "Mobile code" };

/** Audit actions, in the order shown in the filter. */
export const ACTION_LABELS: Record<string, string> = {
  "access_request.approved": "Request approved",
  "access_request.rejected": "Request rejected",
  "user.blocked": "User blocked",
  "user.unblocked": "User unblocked",
  "user.signed_out_everywhere": "User signed out everywhere",
  "user.temp_password_issued": "New temporary password",
  "password_reset.dismissed": "Password reset dismissed",
  "admin.added": "Admin added",
  "admin.role_changed": "Admin role changed",
  "admin.removed": "Admin removed",
  "admin.signed_in": "Signed in",
};
