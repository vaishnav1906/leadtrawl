import HawkMark from "./HawkMark";
import { REPO } from "./Nav";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__word" aria-hidden="true">PINHAWK</div>
      <div className="wrap footer__row">
        <a className="nav__brand" href="#top"><HawkMark /> Pinhawk</a>
        <p>
          Pinhawk reads publicly visible Google Maps listings. You are responsible for following Google&apos;s terms, your local privacy
          and anti-spam laws, and for how you use the data you collect.
        </p>
        <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </footer>
  );
}
