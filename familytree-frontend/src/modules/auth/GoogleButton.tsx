import { useEffect, useRef } from "react";
import { google_client_id } from "../../constants/Strings";

declare global {
  interface Window {
    google?: any;
  }
}

/** Google sign-in button (Google Identity Services). Renders nothing unless VITE_GOOGLE_CLIENT_ID is set. */
const GoogleButton = ({ onCredential }: { onCredential: (idToken: string) => void }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!google_client_id) return;
    const render = () => {
      if (!window.google || !ref.current) return;
      window.google.accounts.id.initialize({
        client_id: google_client_id,
        callback: (response: any) => onCredential(response.credential),
      });
      window.google.accounts.id.renderButton(ref.current, { theme: "outline", size: "large", width: 400, text: "continue_with" });
    };
    if (window.google) {
      render();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
  }, [onCredential]);

  if (!google_client_id) return null;
  return <div ref={ref} className="d-flex justify-content-center" data-testid="google-button" />;
};

export default GoogleButton;
