import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "fs";

// The games in public/games are plain static pages. This serves them in dev,
// and gives /games its own title and share image in the build.
const gamesPages = (): Plugin => {
  let outDir = "";
  return {
    name: "games-pages",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const slug = req.url?.match(/^\/games\/([\w-]+)\/?(?=$|\?)/)?.[1];
        if (slug && fs.existsSync(`public/games/${slug}/index.html`)) {
          req.url = `/games/${slug}/index.html`;
        }
        next();
      });
    },
    closeBundle() {
      const home = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
      const appsPage = home
        .replaceAll("Pau Kuntong — Full-stack Engineer &amp; Founder", "Apps by Pau Kuntong")
        .replaceAll("Full-stack engineer &amp; founder. I build apps, games, websites, and other software with AI.", "Explore Pau Kuntong’s iOS apps and games on the App Store.")
        .replaceAll('https://www.paukuntong.xyz/"', 'https://www.paukuntong.xyz/apps"');
      fs.writeFileSync(path.join(outDir, "apps/index.html"), appsPage);
      const title = "Games by Pau Kuntong";
      const description = "Browser games built with AI. Play them on a computer or a phone.";
      const url = "https://www.paukuntong.xyz/games";
      const page = home
        .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${description}`)
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
        .replace(/(<meta property="og:description" content=")[^"]*/, `$1${description}`)
        .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
        .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
        .replace(/(<meta property="og:image" content=")[^"]*/, "$1https://www.paukuntong.xyz/games/covers/the-last-toll.jpg")
        .replace(/(<meta property="og:image:alt" content=")[^"]*/, "$1A scene from The Last Toll")
        .replace(/(<meta name="twitter:card" content=")[^"]*/, "$1summary_large_image");
      fs.writeFileSync(path.join(outDir, "games/index.html"), page);
    },
  };
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    gamesPages(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  base: "/",
}));
