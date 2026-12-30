import { useEffect, useState } from "react";

const localTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});

export default function Location() {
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
        <path d="M20 10c0 5.4-8 12-8 12S4 15.4 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.8" />
      </svg>
      Washington, DC <span>{time}</span>
    </div>
  );
}
