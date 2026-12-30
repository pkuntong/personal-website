import SiteLayout from "@/components/SiteLayout";
import { games } from "@/data/games";

const Games = () => (
  <SiteLayout>
    <section className="games">
      <h1>Games</h1>
      <p className="bio">Games I built with AI. They all run in the browser, on a computer or a phone.</p>
      <ul className="game-grid">
        {games.map(({ title, description, href, cover, external }, i) => (
          <li key={href}>
            <a href={href} {...(external && { target: "_blank", rel: "noreferrer" })}>
              <img src={cover} alt="" width="1200" height="630" loading={i < 3 ? "eager" : "lazy"} />
              <h2>
                {title}
                {external && (
                  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3.5 12.5l9-9m-8 0h8v8" />
                  </svg>
                )}
              </h2>
              <p>{description}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  </SiteLayout>
);

export default Games;
