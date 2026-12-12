import { useEffect, useState, type ReactNode } from "react";
import { socialLinks } from "@/data/siteContent";

const localTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});

function Location() {
  const [time, setTime] = useState(() => localTime.format());

  useEffect(() => {
    let timer: number;
    function tick() {
      setTime(localTime.format());
      timer = window.setTimeout(tick, 60000 - (Date.now() % 60000));
    }
    tick();
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="location flex items-center whitespace-nowrap">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <ellipse cx="12" cy="12" rx="4.25" ry="9.5" />
        <path d="M2.5 12h19" />
      </svg>
      Washington, DC <span>{time}</span>
    </div>
  );
}

function ThemeToggle() {
  const [light, setLight] = useState(() => document.documentElement.dataset.theme === "light");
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

const SiteLayout = ({ children }: { children: ReactNode }) => (
  <div className="site">
    <header className="flex items-center">
      <a className="monogram" href="/" aria-label="Pau Kuntong home">
        <svg width="47" height="32" viewBox="0 0 47 32" aria-hidden="true">
          <path fill="currentColor" fillRule="evenodd" stroke="none"
            d="M1 30V2h12a10 10 0 0 1 0 20H8v8zm7-14h4.5a4 4 0 0 0 0-8H8zM24 2h7v11L39 2h8L36.4 15.4 47 30h-8.5L31 18.6V30h-7z" />
        </svg>
      </a>
      <Location />
      <ThemeToggle />
    </header>

    <main>{children}</main>

    <footer className="flex items-center justify-between">
      <nav className="flex items-center" aria-label="Find me online">
        {socialLinks.map(({ label, href }) => (
          <a className="flex items-center" key={label} href={href} target="_blank" rel="noreferrer">
            {label}
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 12.5l9-9m-8 0h8v8" />
            </svg>
          </a>
        ))}
      </nav>
      <p className="quote">
        <q>Rushing is the enemy of perfection.</q> <span>— Rickson Gracie</span>
      </p>
    </footer>
  </div>
);

export default SiteLayout;
