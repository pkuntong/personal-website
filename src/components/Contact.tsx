import { useEffect, useState } from "react";
import { email } from "@/data/siteContent";

export default function Contact() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setMessage("Copied!");
    } catch {
      setMessage("Select the email to copy it");
    }
  }

  return (
    <div className="contact flex items-center">
      <a href={`mailto:${email}`} className="email flex items-center">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="4.5" width="20" height="15" rx="3" />
          <path d="m3 6 8 6.2a1.7 1.7 0 0 0 2 0L21 6" />
        </svg>
        {email}
      </a>
      <button onClick={copyEmail} className="round-button copy" aria-label="Copy email address">
        <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
          {message === "Copied!" ? (
            <path d="m4 12 5 5L20 6" />
          ) : (
            <>
              <rect x="8.5" y="8.5" width="12.5" height="13" rx="2.5" />
              <path d="M5 15.5A2.5 2.5 0 0 1 2.5 13V5A2.5 2.5 0 0 1 5 2.5h8A2.5 2.5 0 0 1 15.5 5" />
            </>
          )}
        </svg>
      </button>
      <span role="status" className="copy-feedback">{message}</span>
    </div>
  );
}
