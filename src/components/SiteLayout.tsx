import Contact from "./Contact";
import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { socialLinks } from "@/data/siteContent";

function ThemeToggle() {
  const [light, setLight] = useState(() => document.documentElement.dataset.theme !== "dark");
  const label = light ? "Switch to dark mode" : "Switch to light mode";

  useEffect(() => {
    const color = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  }, [light]);

  function toggleTheme() {
    const theme = light ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    setLight(!light);
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // The toggle still works when storage is blocked.
    }
  }

  return (
    <button className="round-button theme-toggle" onClick={toggleTheme} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        {light ? (
          <path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5" />
          </>
        )}
      </svg>
    </button>
  );
}

export default function SiteLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div className="site">
      <header className="container-width">
        <a className="brand" href="/" aria-label="Pau Kuntong home">
          <svg width="36" height="26" viewBox="0 0 47 32" aria-hidden="true">
            <path fill="currentColor" fillRule="evenodd" stroke="none"
              d="M1 30V2h12a10 10 0 0 1 0 20H8v8zm7-14h4.5a4 4 0 0 0 0-8H8zM24 2h7v11L39 2h8L36.4 15.4 47 30h-8.5L31 18.6V30h-7z" />
          </svg>
        </a>
        <nav aria-label="Main">
          <a href="/" aria-current={pathname === "/" ? "page" : undefined}>Home</a>
          <a href="/apps" aria-current={pathname === "/apps" ? "page" : undefined}>Apps</a>
          <a href="/games" aria-current={pathname.startsWith("/games") ? "page" : undefined}>Games</a>
        </nav>
        <ThemeToggle />
      </header>

      <main>{children}</main>

      <footer className="container-width">
        <span>© {new Date().getFullYear()} Pau Kuntong</span>
        <Contact />
        <nav aria-label="Find me online">
          {socialLinks.map(({ label, href }) => (
            <a key={label} href={href} target="_blank" rel="noreferrer">
              {label}
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3.5 12.5l9-9m-8 0h8v8" />
              </svg>
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
