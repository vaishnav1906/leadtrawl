import { useEffect, useState } from "react";
import HawkMark from "./HawkMark";

export const REPO = "https://github.com/vaishnav1906/pinhawk";

export default function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="nav" data-solid={solid ? "1" : "0"}>
      <a className="nav__brand" href="#top" aria-label="Pinhawk, back to top">
        <HawkMark /> Pinhawk
      </a>
      <nav className="nav__links" aria-label="Sections">
        <a href="#demo">Demo</a>
        <a href="#output">Output</a>
        <a href="#features">Features</a>
        <a href="#start">Get started</a>
        <a className="nav__cta" href={REPO} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </nav>
    </header>
  );
}
