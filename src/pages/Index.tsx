import Contact from "@/components/Contact";
import SiteLayout from "@/components/SiteLayout";

const Index = () => (
  <SiteLayout>
    <section className="intro">
      <p className="availability flex items-center">Open to opportunities</p>
      <h1>Pau Kuntong<span>.</span></h1>
      <p className="role">Full-stack engineer &amp; founder</p>
      <p className="bio">
        I build apps for the web and iOS. I made{" "}
        <a href="https://apps.apple.com/us/app/wishnest-family-wishlists/id6840384868">Wishnest</a>{" "}
        to help families share gift ideas and{" "}
        <a href="https://apps.apple.com/us/app/livyflow-zero-based-budgeting/id6755669004">LivyFlow</a>{" "}
        to make budgeting private and simple.
      </p>
      <Contact />
    </section>
    <figure className="portrait">
      <img src="/portrait-fisheye.jpg" alt="Cyberpunk portrait of Pau Kuntong" width="400" height="400" />
      <figcaption aria-hidden="true">
        Pau Kuntong
        <svg width="42" height="42" viewBox="0 0 44 44">
          <path d="M17 3Q22 23 26 41M4 16Q21 21 40 28M8 36Q22 23 36 8M5 27Q20 25 40 16M14 40Q22 22 29 4M7 9Q18 21 37 36" />
        </svg>
      </figcaption>
    </figure>
  </SiteLayout>
);

export default Index;
