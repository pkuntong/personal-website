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
  game("the-last-toll", "The Last Toll", "A small knight, a flooded ruin and three bosses between you and a cursed bell.", true),
  game("tephra", "Tephra", "Ride a plywood board down an erupting volcano with a wall of ash behind you.", true),
  game("landfall", "Landfall", "Hold a shelled city street against an alien invasion, or sit back and watch the war."),
  game("overcity", "Overcity", "First-person downhill mountain biking on a ridge under an upside-down city."),
  game("outer-reef", "Outer Reef", "Get towed into giant waves, ride the barrel and outrun the whitewater.", true),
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
    "title": "Redline MX",
    "description": "Race a motocross bike across a rugged dirt circuit through jumps, ruts and high-speed corners.",
    "href": "https://redline-mx-sierra-72.paukuntong.chatgpt.site",
    "poster": "motocross",
    "genre": "Motocross racing",
    "external": true
  },
  {
    "title": "Dustline",
    "description": "A cinematic desert action game set around a remote outpost. Take on missions across a hostile landscape.",
    "href": "https://dustline-outpost-07.paukuntong.chatgpt.site",
    "poster": "desert",
    "genre": "Tactical action",
    "external": true
  },
];

export const featuredGames = games.filter((item) => item.featured);
