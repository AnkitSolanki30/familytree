import { ReactNode } from "react";
import "./Auth.scss";

/** Two-column frame for the admin sign-in page (dark panel, so it is never mistaken for the family site). */
const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div id="admin_auth_screen">
    <section className="auth_brand">
      <div className="d-flex align-items-center gap-2 brand_logo">
        <img src="/images/logo.svg" alt="" width={28} height={28} className="brand_logo_img" />
        FamilyTree <span>Admin</span>
      </div>
      <div className="brand_copy">
        <h2>Admin console</h2>
        <p>Approve access requests, look after users and trees, and see what changed. Every action here is recorded in the audit log.</p>
      </div>
    </section>
    <section className="auth_panel">
      <div className="auth_card">{children}</div>
    </section>
  </div>
);

export default AuthLayout;
