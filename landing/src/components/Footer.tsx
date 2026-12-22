import Mark from "./Mark";
import { REPO } from "./Nav";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__word" aria-hidden="true">LEADTRAWL</div>
      <div className="wrap footer__row">
        <a className="nav__brand" href="#top"><Mark /> Leadtrawl</a>
        <p>
          Leadtrawl reads publicly visible Google Maps listings. You are responsible for following Google&apos;s terms, your local privacy
          and anti-spam laws, and for how you use the data you collect.
        </p>
        <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </footer>
  );
}
