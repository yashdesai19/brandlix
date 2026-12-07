import type { Metadata } from "next";
import { pageMetadata } from "../_seo/page-metadata";
import "@/styles/fonts-shell.css";
import "@/styles/shell.css";
import "@/styles/contact.css";
import { ProjectBrief } from "@/components/contact/ProjectBrief";
import { CopyEmailButton } from "@/components/shell/CopyEmailButton";
import { PageTransition } from "@/components/shell/PageTransition";
import { ShellEffects } from "@/components/shell/ShellEffects";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteNav } from "@/components/shell/SiteNav";
import { SITE, mailHref, telHref, whatsappHref } from "@/config/site";
import { hasServiceCredentials } from "@/lib/supabase/service";

export const metadata: Metadata = pageMetadata({
  title: "Contact — Brandlix",
  description: "Start a project with Brandlix. Tell us what you're building.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <SiteNav page="contact" />
      <PageTransition />
      <main id="main">
        <section className="hero" aria-labelledby="h1">
          <div><p className="lab rv"><b>Contact</b>Start a project</p>
            <h1 className="h1" id="h1" style={{ marginTop: 22 }}><span className="ln"><span>Have a brand worth</span></span><span className="ln"><span><em>remembering?</em></span></span></h1></div>
          <div className="mailbig rv"><p style={{ color: "var(--mut)" }}>Answer four quick questions below, or simply write to us.</p><a href={mailHref}>{SITE.email}</a><CopyEmailButton /></div>
        </section>

        {/* Online when Supabase is configured: briefs are stored and shown in /admin/inquiries */}
        <ProjectBrief online={hasServiceCredentials()} />

        {/* Phone, WhatsApp, address and hours appear only once they are filled in SITE (src/config/site.ts). */}
        <section className="other" aria-labelledby="h-other"><h2 className="sr" id="h-other">Other ways to reach us</h2>
          <div className="rv"><h3>Email</h3><a href={mailHref}>{SITE.email}</a></div>
          {SITE.phone && <div className="rv"><h3>Phone</h3><a href={telHref(SITE.phone)}>{SITE.phone}</a></div>}
          {SITE.whatsapp && <div className="rv"><h3>WhatsApp</h3><a href={whatsappHref(SITE.whatsapp)} target="_blank" rel="noopener">{SITE.whatsapp}</a></div>}
          {SITE.address && <div className="rv"><h3>Studio</h3><p>{SITE.address}</p></div>}
          {SITE.hours && <div className="rv"><h3>Hours</h3><p>{SITE.hours}</p></div>}
          <div className="rv"><h3>Response time</h3><p>{SITE.replyNote}</p></div>
        </section>

        <section className="next" aria-labelledby="h-next">
          <p className="lab rv"><b>After you write</b>What happens next</p><h2 className="h2" id="h-next" style={{ marginTop: 20 }}><span className="ln"><span>Three simple <em>steps.</em></span></span></h2>
          <ol>
            <li className="rv"><small>01</small><h3>We reply</h3><p>{SITE.replyNote}</p></li>
            <li className="rv"><small>02</small><h3>Intro call</h3><p>A short call to understand your brand, audience and goals.</p></li>
            <li className="rv"><small>03</small><h3>Your quote</h3><p>A clear proposal with scope, stages and a quote for your project.</p></li>
          </ol>
        </section>
      </main>
      <SiteFooter />
      <ShellEffects />
    </>
  );
}
