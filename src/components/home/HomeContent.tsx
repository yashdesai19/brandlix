/* eslint-disable @next/next/no-img-element -- brand logos are canvas-painted data URLs, not files */
import { SITE, mailHref, telHref, whatsappHref } from "@/config/site";
import { BRANDS, PROCESS, SERVICES, pad2 } from "@/data/home";
import { PHILO_STAGE_SVG, PROCESS_STAGE_SVG } from "./artwork";
import { LogoWordLetters } from "@/components/brand/Logo";

/** 1×1 transparent placeholder; the real logo is painted once fonts have loaded (lib/home/init.ts). */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const Wordmark = LogoWordLetters;

/** The six homepage chapters. Markup mirrors the approved index.html so the scroll choreography finds the same elements. */
export function HomeContent() {
  return (
    <>
      {/* 01 INTRODUCE */}
      <section className="hero" data-scene="hero" aria-labelledby="h1">
        <div className="top inner"><h1 id="h1" className="rv-in">We make brands <em>impossible</em> to ignore.</h1>
          <div className="meta rv-in"><p>Brandlix is a graphic design &amp; branding studio. Identity, packaging, print and social — designed as one system.</p><a href="/contact">Start a project</a></div></div>
        <div></div>
        <div><div className="wm" aria-label="Brandlix"><Wordmark /></div>
          <div className="foot"><span>01 — Introduce</span><span>Scroll to see how a brand is built ↓</span></div></div>
        <div className="fb" data-fb="jars" data-p="lumora" aria-hidden="true"></div>
      </section>

      {/* 02 PHILOSOPHY */}
      <section id="philo" data-scene="philo" aria-labelledby="h-philo">
        <div className="stick">
          <div className="ptext"><p className="lab"><b>02</b>Philosophy</p>
            <h2 className="h2 rv" id="h-philo"><span className="ln"><span>Good design is</span></span><span className="ln"><span>more than <em>just a logo</em><i className="chip-y"></i></span></span></h2>
            <ol className="psteps">
              <li className="ps"><h3>01 · The idea</h3><p>Every brand starts as a rough sketch — a feeling about who you are and who you&apos;re for.</p></li>
              <li className="ps"><h3>02 · The mark</h3><p>We refine it on a grid until it works at 16 pixels and on a 6-metre billboard.</p></li>
              <li className="ps"><h3>03 · The identity</h3><p>Typography, colour and voice turn a mark into something people recognise without reading.</p></li>
              <li className="ps"><h3>04 · The system</h3><p>Rules applied to every touchpoint — so the brand looks like itself everywhere.</p></li>
            </ol>
            <p className="why">Consistency builds recognition, recognition builds trust. Strategy decides what to be consistent about.</p>
          </div>
          <svg id="philo-stage" viewBox="0 0 660 660" role="img" aria-label="A rough logo sketch becomes a refined mark, then a full identity and brand system" dangerouslySetInnerHTML={{ __html: PHILO_STAGE_SVG }} />
        </div>
        <div className="endmark" data-scene="philo-end" aria-hidden="true"></div>
      </section>

      {/* 03 OUR WORK */}
      <section id="work" className="wintro" data-scene="workintro" aria-labelledby="h-work">
        <div className="inner"><p className="lab"><b>03</b>Our work</p><h2 className="h2 rv" id="h-work"><span className="ln"><span>Six brands.</span></span><span className="ln"><span><em>Six worlds.</em></span></span></h2></div>
        <p className="inner">Concept projects created to show how we think — each one a complete system: logo, palette, type, packaging, stationery and social. These are not real clients.</p>
      </section>
      <div id="work-chapters">
        {BRANDS.map((b, i) => (
          <section key={b.key} className={`bch ${b.dark ? "dark" : ""}`} data-scene={`b-${b.key}`} id={`p-${b.key}`} aria-labelledby={`t-${b.key}`}>
            <div className="plate" style={{ background: b.plate }}></div><div className="ghost" aria-hidden="true">{b.name.toUpperCase()}</div>
            <div className="fb" data-fb={b.fb[0]} data-p={b.fb[1]} aria-hidden="true"></div>
            <div className="binfo">
              <p className="lab"><b>{pad2(i + 1)} / {pad2(BRANDS.length)}</b>{b.cat} · <span className="cp">Concept project</span></p>
              <img className="blogo" alt={`${b.full} logo (concept)`} src={BLANK} data-brand={b.key} />
              <h3 className="btitle" id={`t-${b.key}`}>{b.full}</h3>
              <p className="bdesc">{b.desc}</p>
              <div className="bsys">
                <div><p className="mini">Palette</p><ul className="chips">{b.pal.map((c, k) => <li key={c}><i style={{ background: c }}></i><span>{b.names[k]}<br />{c}</span></li>)}</ul></div>
                <div><p className="mini">Typeface</p><p className="aa" style={{ fontFamily: `'${b.font}'`, fontWeight: b.fw, fontStyle: b.it ? "italic" : undefined }}>Aa</p><span className="fn">{b.font.replace(" Variable", "")}</span></div>
              </div>
              <p className="apps"><span>Logo</span><span>Packaging</span><span>Stationery</span><span>Social</span></p>
            </div>
          </section>
        ))}
      </div>

      {/* 04 SERVICES */}
      <section id="services" className="sintro" data-scene="svcintro" aria-labelledby="h-svc"><div className="inner"><p className="lab"><b>04</b>Services</p><h2 className="h2 rv" id="h-svc"><span className="ln"><span>What we make,</span></span><span className="ln"><span><em>piece by piece.</em></span></span></h2></div></section>
      <div id="svc-list">
        {SERVICES.map((s, i) => (
          <div key={s.key} className="svc" data-scene={s.key} id={s.key}>
            <div className="fb" data-fb={s.fb[0]} data-p={s.fb[1]} aria-hidden="true"></div>
            <div className="svinfo"><p className="lab"><b>{pad2(i + 1)}</b>Service</p><h3>{s.title}</h3><p className="sd">{s.description}</p><ul className="gets">{s.includes.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
        ))}
      </div>

      {/* 05 PROCESS */}
      <section id="process" data-scene="process" aria-labelledby="h-proc">
        <div className="stick">
          <div><p className="lab"><b>05</b>Our process</p><h2 className="h2 rv" id="h-proc" style={{ fontSize: "clamp(34px,4.6vw,74px)", marginTop: 20 }}><span className="ln"><span>From an idea to a</span></span><span className="ln"><span><em>brand people remember.</em></span></span></h2><ol className="plist" id="proc-steps">{PROCESS.map(([t, d], i) => <li key={t} className="pst"><span className="n">{pad2(i + 1)}</span><div><h3>{t}</h3><p>{d}</p></div></li>)}</ol></div>
          <svg id="proc-stage" viewBox="0 0 600 600" role="img" aria-label="One concept brand, Kettle and Crumb bakery, shown at each stage of the process" dangerouslySetInnerHTML={{ __html: PROCESS_STAGE_SVG }} />
        </div>
        <div className="endmark" data-scene="process-end" aria-hidden="true"></div>
      </section>

      {/* 06 CTA */}
      <section id="cta" className="cta" data-scene="cta" aria-labelledby="h-cta">
        <p className="lab inner" style={{ justifyContent: "center" }}><b>06</b>Let&apos;s talk</p>
        <h2 className="h2 rv inner" id="h-cta"><span className="ln"><span>Have a brand worth</span></span><span className="ln"><span><em>remembering?</em></span></span></h2>
        <a className="btn" href="/contact" data-title="talk">Start a project <i></i></a>
        <p className="sub">Tell us what you&apos;re building. <span>{SITE.replyNote}</span></p>
        <div className="space"></div>
        <div className="fb" data-fb="stationery" data-p="mira" aria-hidden="true"></div>
        <div className="endwm" aria-hidden="true"><Wordmark /></div>
      </section>
    </>
  );
}

/** The homepage keeps its own approved footer (it differs slightly from the shared one: FILE-DECISIONS C5). */
const HOME_SOCIALS = [["instagram", "Instagram"], ["behance", "Behance"], ["linkedin", "LinkedIn"]] as const;

export function HomeFooter() {
  return (
    <footer data-scene="foot">
      <div className="fgrid"><div><p className="fbig">New brand, rebrand or packaging? <a href={mailHref}>{SITE.email}</a></p>{SITE.phone && <p className="fphone">Call or WhatsApp <a href={telHref(SITE.phone)}>{SITE.phone}</a>{SITE.whatsapp && <> · <a href={whatsappHref(SITE.whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}</p>}</div>
        <div><h4>Studio</h4><ul><li><a href="#work">Work</a></li><li><a href="#services">Services</a></li><li><a href="#process">Process</a></li></ul></div>
        <div><h4>Services</h4><ul><li>Brand identity</li><li>Packaging</li><li>Print &amp; social</li></ul></div>
        {HOME_SOCIALS.some(([k]) => SITE.socials[k]) ? (
          <div><h4>Follow</h4><ul>{HOME_SOCIALS.map(([k, label]) => (SITE.socials[k] ? <li key={k}><a href={SITE.socials[k]} target="_blank" rel="noopener noreferrer">{label}</a></li> : null))}</ul></div>
        ) : (
          // no social profiles yet: the column offers the ways to reach the studio instead of dead names
          <div><h4>Get in touch</h4><ul><li><a href={mailHref}>Email us</a></li>{SITE.phone && <li><a href={telHref(SITE.phone)}>Call us</a></li>}{SITE.whatsapp && <li><a href={whatsappHref(SITE.whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>}</ul></div>
        )}</div>
      <div className="fbot"><span>© 2026 Brandlix. Graphic design &amp; branding studio.</span><span>All projects shown are fictional concept work.</span></div>
    </footer>
  );
}
