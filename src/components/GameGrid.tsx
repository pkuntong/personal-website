import type { Game } from "@/data/games";
import "./game-poster.css";

export default function GameGrid({ items, heading: Heading = "h2" }: { items: Game[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="game-grid">
      {items.map(({ title, description, href, cover, external, poster, genre }, i) => (
        <li key={href}>
          <a href={href} {...(external && { target: "_blank", rel: "noreferrer" })}>
            <div className="cover">
              {cover ? (
                <img src={cover} alt="" width="1200" height="630" loading={i < 3 ? "eager" : "lazy"} />
              ) : (
                <div className={`game-poster game-poster--${poster ?? "default"}`} aria-hidden="true">
                  <span className="game-poster__genre">{genre}</span>
                  <span className="game-poster__title">{title}</span>
                  <span className="game-poster__action">Play</span>
                </div>
              )}
            </div>
            <div className="game-title">
              <Heading>{title}</Heading>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                {external ? <path d="M5 19 19 5M5 5h14v14" /> : <path d="M3 12h17m-7-7 7 7-7 7" />}
              </svg>
            </div>
            <p>{description}</p>
          </a>
        </li>
      ))}
    </ul>
  );
}
