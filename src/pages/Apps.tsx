import AppGrid from "@/components/AppGrid";
import SiteLayout from "@/components/SiteLayout";

export default function Apps() {
  return (
    <SiteLayout>
      <section className="library container-width">
        <h1>Apps</h1>
        <p>Explore my iOS apps and games on the <a className="underline underline-offset-4" href="https://apps.apple.com/us/developer/pau-kuntong/id1844365123">App Store</a>.</p>
        <AppGrid />
      </section>
    </SiteLayout>
  );
}
