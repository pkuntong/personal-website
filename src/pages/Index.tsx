import AppGrid from "@/components/AppGrid";
import GameGrid from "@/components/GameGrid";
import Location from "@/components/Location";
import SiteLayout from "@/components/SiteLayout";
import Trailer from "@/components/Trailer";
import { featuredGames } from "@/data/games";

const Index = () => (
  <SiteLayout>
    <section className="intro">
      <Location />
      <h1>Full-stack engineer <em>&amp; founder</em></h1>
      <p>I build apps, games, and websites with AI.</p>
    </section>

    <div className="skyline">
      <a className="bike" href="/games/washington-ride/" aria-label="Play Ride a bike through Washington">
        <span>Ride through DC →</span>
      </a>
    </div>

    <section className="featured container-width" aria-labelledby="trailer-title">
      <div className="section-heading">
        <h2 id="trailer-title">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
            <path d="m10 8.8 5.2 3.2-5.2 3.2Z" />
          </svg>
          New trailer
        </h2>
      </div>
      <Trailer />
    </section>

    <section className="featured container-width" aria-labelledby="apps-title">
      <div className="section-heading">
        <h2 id="apps-title">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            {[3, 14].flatMap(x => [3, 14].map(y => <rect key={x + "-" + y} x={x} y={y} width="7" height="7" rx="2" />))}
          </svg>
          Featured apps
        </h2>
        <a href="/apps">All apps <span aria-hidden="true">→</span></a>
      </div>
      <AppGrid featured />
    </section>

    <section className="featured container-width" aria-labelledby="featured-title">
      <div className="section-heading">
        <h2 id="featured-title">
          <svg width="25" height="25" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5.5h8c3 0 4.2 2.3 4.8 5l1.2 6a2.75 2.75 0 0 1-4.7 2.4l-2.6-3H9.3l-2.6 3A2.75 2.75 0 0 1 2 16.5l1.2-6c.6-2.7 1.8-5 4.8-5Z" />
            <path d="M6 10.8h4m-2-2v4m7-1.1h.1m2.1-2h.1" strokeWidth="2" />
          </svg>
          Featured games
        </h2>
        <a href="/games">
          All games
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12h17m-7-7 7 7-7 7" />
          </svg>
        </a>
      </div>
      <GameGrid items={featuredGames} heading="h3" />
    </section>
  </SiteLayout>
);

export default Index;
