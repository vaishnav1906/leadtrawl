import { useEffect, useState } from "react";
import Mark from "./Mark";

export const REPO = "https://github.com/vaishnav1906/leadtrawl";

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
      <a className="nav__brand" href="#top" aria-label="Leadtrawl, back to top">
        <Mark /> Leadtrawl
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
