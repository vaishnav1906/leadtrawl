import Nav from "./components/Nav";
import Hero from "./components/Hero";
import Statement from "./components/Statement";
import Steps from "./components/Steps";
import DemoVideo from "./components/DemoVideo";
import Output from "./components/Output";
import Features from "./components/Features";
import Marquee from "./components/Marquee";
import GetStarted from "./components/GetStarted";
import Footer from "./components/Footer";
import { useSmoothScroll } from "./hooks/useSmoothScroll";

export default function App() {
  useSmoothScroll();
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Statement />
        <Steps />
        <DemoVideo />
        <Output />
        <Features />
        <Marquee />
        <GetStarted />
      </main>
      <Footer />
    </>
  );
}
