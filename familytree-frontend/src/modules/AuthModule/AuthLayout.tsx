import { ReactNode } from "react";
import "./Auth.scss";

/** Two-column frame for every sign-in page. */
const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div id="auth_screen" className="auth_layout">
    <section className="auth_brand" aria-hidden="false">
      <div className="d-flex align-items-center gap-2 brand_logo">
        <img src="/images/logo.svg" alt="" width={28} height={28} className="brand_logo_img" />
        FamilyTree
      </div>
      <div className="brand_copy">
        <h2>Keep your whole family in one place.</h2>
        <p>Build your tree together, save photos and stories, and never miss a birthday, anniversary or shraddh again.</p>
        <ul className="brand_points">
          <li><strong>Private</strong> only your family sees it</li>
          <li><strong>Together</strong> everyone can add</li>
          <li><strong>Hindi + English</strong> more languages soon</li>
        </ul>
      </div>
    </section>
    <section className="auth_panel">
      <div className="auth_card">{children}</div>
    </section>
  </div>
);

export default AuthLayout;
