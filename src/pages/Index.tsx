import Contact from "@/components/Contact";
import SiteLayout from "@/components/SiteLayout";

const Index = () => (
  <SiteLayout>
    <section className="intro">
      <h1 className="role">Full-stack engineer &amp; founder</h1>
      <p className="bio">I build apps, <a href="/games">games</a>, websites, and other software with AI.</p>
      <Contact />
    </section>
  </SiteLayout>
);

export default Index;
