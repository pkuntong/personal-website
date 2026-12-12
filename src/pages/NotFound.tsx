import SiteLayout from "@/components/SiteLayout";

const NotFound = () => (
  <SiteLayout>
    <section className="not-found">
      <p>404</p>
      <h1>Page not found<span>.</span></h1>
      <a href="/">Return home</a>
    </section>
  </SiteLayout>
);

export default NotFound;
