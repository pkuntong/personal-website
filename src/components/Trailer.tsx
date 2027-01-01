// The Silverback trailer. Every frame was filmed inside the game itself.
export default function Trailer() {
  return (
    <figure className="trailer">
      <video
        controls
        playsInline
        preload="none"
        poster="/trailers/silverback.jpg"
        width="1920"
        height="1080"
        aria-label="Silverback trailer"
      >
        <source src="/trailers/silverback.mp4" type="video/mp4" />
        <a href="/trailers/silverback.mp4">Watch the Silverback trailer</a>
      </video>
      <figcaption>
        <strong>Silverback</strong>
        <span>100 men against one gorilla. Every shot was filmed inside the game.</span>
      </figcaption>
    </figure>
  );
}
