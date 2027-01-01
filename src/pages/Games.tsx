import GameGrid from "@/components/GameGrid";
import SiteLayout from "@/components/SiteLayout";
import Trailer from "@/components/Trailer";
import { games } from "@/data/games";

const Games = () => (
  <SiteLayout>
    <section className="library container-width">
      <h1>Games</h1>
      <p>I built these games with AI. Play in your browser on a computer or phone.</p>
      <Trailer />
      <GameGrid items={games} />
    </section>
  </SiteLayout>
);

export default Games;
