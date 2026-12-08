import { LogoWord } from "@/components/brand/Logo";
import { SITE, mailHref, telHref, whatsappHref } from "@/config/site";

const SOCIALS = [["instagram", "Instagram"], ["behance", "Behance"], ["linkedin", "LinkedIn"]] as const;

/** Shared footer (footer.html). Social links stay hidden until they are filled in SITE. */
export function SiteFooter() {
  return (
    <footer className="ft">
      <div className="fgrid">
        <div><p className="fbig">New brand, rebrand or packaging? <a href={mailHref}>{SITE.email}</a></p>{SITE.phone && <p className="fphone">Call or WhatsApp <a href={telHref(SITE.phone)}>{SITE.phone}</a>{SITE.whatsapp && <> · <a href={whatsappHref(SITE.whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}</p>}</div>
        <div><h3>Studio</h3><ul><li><a href="/#work">Work</a></li><li><a href="/studio">Studio</a></li><li><a href="/contact">Contact</a></li></ul></div>
        <div><h3>Services</h3><ul><li><a href="/#services">Brand identity</a></li><li><a href="/#services">Packaging</a></li><li><a href="/#services">Print &amp; social</a></li></ul></div>
        <div><h3>Get in touch</h3><ul><li><a href={mailHref}>Email us</a></li>{SITE.phone && <li><a href={telHref(SITE.phone)}>Call us</a></li>}{SITE.whatsapp && <li><a href={whatsappHref(SITE.whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>}{SOCIALS.map(([key, label]) => (SITE.socials[key] ? <li key={key}><a href={SITE.socials[key]}>{label}</a></li> : null))}</ul></div>
      </div>
      <div className="fwm" aria-hidden="true"><LogoWord /></div>
      <div className="fbot"><span>© 2026 Brandlix. Graphic design &amp; branding studio.</span><span>Concept work is labelled as such.</span></div>
    </footer>
  );
}

/** "Have a brand worth remembering?" band shown above the footer on inner pages (not on Contact). */
export function CtaBand() {
  return (
    <section className="ctaband" aria-labelledby="h-cta"><p className="lab rv" style={{ justifyContent: "center" }}><b>Next</b>Let&apos;s talk</p><h2 className="h2" id="h-cta"><span className="ln"><span>Have a brand worth</span></span><span className="ln"><span><em>remembering?</em></span></span></h2><a className="btn" href="/contact" data-title="talk">Start a project <i></i></a></section>
  );
}
