import { apps } from "@/data/apps";

// Apple's web listing for MakeMeRich redirects to itself. Keep its native iOS link.
function storeLink(href: string) {
  if (href.endsWith("/id6785725689") && !/iPhone|iPad|iPod/.test(navigator.userAgent)) {
    return "https://apps.apple.com/us/developer/pau-kuntong/id1844365123#:~:text=MakeMeRich";
  }
  return href;
}

export default function AppGrid({ featured = false }) {
  const Heading = featured ? "h3" : "h2";
  return (
    <ul className="app-grid">
      {(featured ? apps.slice(0, 3) : apps).map(({ name, description, href }) => (
        <li key={href}>
          <a href={storeLink(href)} target="_blank" rel="noreferrer">
            <img src={`/apps/${href.split("/id")[1]}.jpg`} width="72" height="72" alt="" />
            <div>
              <Heading>{name}</Heading>
              <p>{description}</p>
            </div>
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 12.5l9-9m-8 0h8v8" />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
