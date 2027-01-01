export type Game = {
  title: string;
  description: string;
  href: string;
  cover?: string;
  poster?: "motocross" | "desert";
  genre?: string;
  external?: boolean;
  featured?: boolean;
};

const game = (slug: string, title: string, description: string, featured = false): Game => ({
  title,
  description,
  href: `/games/${slug}/`,
  featured,
  cover: `/games/covers/${slug}.webp`,
});

// Local games live in public/games/<slug>/. External games launch their original hosted builds.
export const games: Game[] = [
  game("ms-aurelia", "MS Aurelia", "A 5v5 bodycam shooter on a deserted cruise ship. Pick a rifle, SMG or sniper and hold the liner.", true),
  game("silverback", "Silverback", "One hundred men, no weapons, and you are the gorilla. Settle the argument.", true),
  game("the-last-toll", "The Last Toll", "A small knight, a flooded ruin and three bosses between you and a cursed bell.", true),
  game("tephra", "Tephra", "Ride a plywood board down an erupting volcano with a wall of ash behind you."),
  game("landfall", "Landfall", "Hold a shelled city street against an alien invasion, or sit back and watch the war."),
  game("overcity", "Overcity", "First-person downhill mountain biking on a ridge under an upside-down city."),
  game("outer-reef", "Outer Reef", "Get towed into giant waves, ride the barrel and outrun the whitewater."),
  game("barrel-line", "Barrel Line", "Skate an elevated railway through a neon city in the rain, dodging trains."),
  game("saltline", "Saltline", "An open coastal city to drive, run jobs in and get chased through."),
  game("same-road", "Same Road", "Drive home through rain and fog from midnight to 6 AM. Something is off."),
  game("kalay-to-hakha", "Kalay to Hakha", "A quiet dusk drive from Kalay up the Chin Hills to Hakha, Myanmar."),
  game("washington-ride", "Ride a bike through Washington", "Cycle the real streets of Washington, DC, on a guided tour or anywhere you like."),
  {
    title: "Ride a bike through Yangon",
    description: "Cycle through Myanmar’s largest city. This one has its own site.",
    href: "https://bikearoundyangon.com/",
    cover: "/games/covers/yangon-ride.webp",
    external: true,
  },
  {
    title: "Redline MX",
    description: "Race a motocross bike across rugged dirt circuits through jumps, ruts and high-speed corners.",
    href: "/games/redline-mx/",
    cover: "/games/redline-mx/title.webp",
    genre: "Motocross racing",
  },
  {
    title: "Dustline",
    description: "A cinematic desert action game with convoy and outpost missions.",
    href: "/games/dustline/",
    cover: "/games/dustline/ridge.jpg",
    genre: "Tactical action",
  },
  {
    title: "Dead Line — Platform 06",
    description: "Survive the zombie outbreak at a dark railway station and fight your way through the next stops.",
    href: "/games/dead-line/",
    cover: "/games/dead-line/station.webp",
    genre: "Survival action",
  },
  {
    title: "Slipstream 1990",
    description: "Select a 1990s car and race through traffic on an atmospheric interstate.",
    href: "/games/slipstream-1990/",
    genre: "Arcade racing",
  },
  {
    title: "Pelagic Blackwater",
    description: "Explore the deep ocean and survive a tense underwater chase.",
    href: "/games/pelagic-blackwater/",
    cover: "/games/pelagic-blackwater/0.jpg",
    genre: "Underwater survival",
  },
  {
    title: "Midnight Pool",
    description: "Play billiards on a realistic table in an atmospheric late-night pool room.",
    href: "/games/midnight-pool/",
    cover: "/games/midnight-pool/table.webp",
    genre: "Sports",
  },
];

export const featuredGames = games.filter((item) => item.featured);
