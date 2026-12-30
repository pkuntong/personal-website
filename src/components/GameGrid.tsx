import type { Game } from "@/data/games";

export default function GameGrid({ items, heading: Heading = "h2" }: { items: Game[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="game-grid">
      {items.map(({ title, description, href, cover, external }, i) => (
        <li key={href}>
          <a href={href} {...(external && { target: "_blank", rel: "noreferrer" })}>
            <div className="cover">
              <img src={cover} alt="" width="1200" height="630" loading={i < 3 ? "eager" : "lazy"} />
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
