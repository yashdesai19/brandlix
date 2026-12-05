import type { Metadata } from "next";
import { pageMetadata } from "../_seo/page-metadata";
import "@/styles/fonts-shell.css";
import "@/styles/shell.css";
import "@/styles/studio.css";
import { STUDIO_STILL_SVG } from "@/components/studio/artwork";
import { PageTransition } from "@/components/shell/PageTransition";
import { ShellEffects } from "@/components/shell/ShellEffects";
import { CtaBand, SiteFooter } from "@/components/shell/SiteFooter";
import { SiteNav } from "@/components/shell/SiteNav";

export const metadata: Metadata = pageMetadata({
  title: "Studio — Brandlix",
  description: "Brandlix is a graphic design and branding studio. What we believe and how we work.",
  path: "/studio",
});

export default function StudioPage() {
  return (
    <>
      <SiteNav page="studio" />
      <PageTransition />
      <main id="main">
        <section className="hero" aria-labelledby="h1">
          <p className="lab rv"><b>Studio</b>About Brandlix</p>
          <h1 className="h1" id="h1"><span className="ln"><span>A small studio</span></span><span className="ln"><span>for brands that want</span></span><span className="ln"><span>to be <em>remembered</em><i className="dot-y"></i></span></span></h1>
          <div><p className="sub rv">Brandlix is a graphic design &amp; branding studio. We build identities, packaging, print and social as one connected system, so your brand looks like itself everywhere.</p>
            <div className="meta rv" style={{ marginTop: 40 }}><span>Identity · Packaging · Print · Social · Campaigns</span><span>Scroll ↓</span></div></div>
        </section>

        <section className="mani" aria-labelledby="h-mani">
          <p className="lab"><b>01</b>What we believe</p><h2 className="sr" id="h-mani">Our beliefs</h2>
          <ol data-focus="">
            <li><small>01</small><p>Strategy <em>before</em> style.<span>We decide what the brand should say before we decide how it looks.</span></p></li>
            <li><small>02</small><p>Consistency beats <em>cleverness.</em><span>Recognition comes from repetition. A system people meet the same way everywhere earns trust.</span></p></li>
            <li><small>03</small><p>Every touchpoint <em>counts.</em><span>The box, the receipt and the Instagram story are all the brand. We design them together.</span></p></li>
            <li><small>04</small><p>Simple is <em>harder.</em><span>We remove until only the idea is left, then make that idea impossible to miss.</span></p></li>
            <li><small>05</small><p>You own <em>everything.</em><span>Clear files, clear rules, no lock-in. Your brand should work long after the project ends.</span></p></li>
          </ol>
        </section>

        <section className="about" aria-labelledby="h-about">
          <div><p className="lab rv"><b>02</b>What we&apos;re like</p><h2 className="h2" id="h-about" style={{ marginTop: 20 }}><span className="ln"><span>Small team.</span></span><span className="ln"><span><em>Full attention.</em></span></span></h2></div>
          <div className="cols rv">
            <div><p>We keep the studio deliberately small. The people you meet at the start are the people who design your brand, with no hand-offs to a team you never see.</p><p>Most of our work is for founders and growing businesses who need a brand that is ready for shelves, screens and print at once.</p></div>
            <div><p>We work in short, visible stages. You see the thinking early, react to real designs rather than descriptions, and know what happens next at every step.</p><p>When we finish, you get a system you can use without us: files, guidelines and templates your team can run with.</p></div>
            <p className="pull">“A logo is a signature. A brand is everything you sign.”</p>
          </div>
        </section>

        <section className="still" aria-labelledby="h-team">
          <figure data-in="">
            <svg viewBox="0 0 1600 760" role="img" aria-label="Studio desk still life: grid paper with a logo sketch, colour swatches, a pencil, printed cards and a type specimen" dangerouslySetInnerHTML={{ __html: STUDIO_STILL_SVG }} />
            <figcaption><span>The studio desk: sketches, swatches and proofs from a working identity.</span><span>Illustration — studio photography coming soon</span></figcaption>
          </figure>
          <div className="team-note rv"><h2 id="h-team">The people behind the work.</h2><p>Team introductions are on their way. Until then, the work speaks for us — and you&apos;ll meet the designers directly on your first call.</p></div>
        </section>

        <section className="disc" aria-labelledby="h-disc">
          <p className="lab rv"><b>03</b>Disciplines</p><h2 className="h2" id="h-disc" style={{ marginTop: 20 }}><span className="ln"><span>What we <em>make.</em></span></span></h2>
          <ul>
            <li className="rv"><small>01</small><h3>Brand identity</h3><p>Strategy, logo, palette, type and the rules that hold them together.</p><i style={{ background: "#161513" }} aria-hidden="true"></i></li>
            <li className="rv"><small>02</small><h3>Packaging</h3><p>Boxes, pouches, labels and print-ready dielines built for the shelf.</p><i style={{ background: "#D9643A" }} aria-hidden="true"></i></li>
            <li className="rv"><small>03</small><h3>Print &amp; stationery</h3><p>Cards, letterheads, brochures and catalogues with real paper in mind.</p><i style={{ background: "#EFEAE1", border: "1px solid #ccc" }} aria-hidden="true"></i></li>
            <li className="rv"><small>04</small><h3>Social media</h3><p>Templates and campaign kits that keep a feed consistent week after week.</p><i style={{ background: "#FFC629" }} aria-hidden="true"></i></li>
            <li className="rv"><small>05</small><h3>Marketing &amp; creative</h3><p>Campaign ideas, posters, ads and outdoor built from one strong idea.</p><i style={{ background: "#2E3B33" }} aria-hidden="true"></i></li>
          </ul>
        </section>

        <section className="how" aria-labelledby="h-how">
          <p className="lab rv"><b>04</b>How we work with you</p><h2 className="h2" id="h-how" style={{ marginTop: 20 }}><span className="ln"><span>Clear from the</span></span><span className="ln"><span><em>first call.</em></span></span></h2>
          <ol>
            <li className="rv"><small>01</small><h3>One point of contact</h3><p>You talk to the designer doing the work. Updates come at agreed moments, not when you chase them.</p></li>
            <li className="rv"><small>02</small><h3>Defined rounds</h3><p>Revision rounds are agreed upfront, so feedback has room and the timeline stays honest.</p></li>
            <li className="rv"><small>03</small><h3>Files you own</h3><p>Every logo, template and source file is handed over, organised and named, with guidelines to use them.</p></li>
          </ol>
        </section>
        <CtaBand />
      </main>
      <SiteFooter />
      <ShellEffects />
    </>
  );
}
