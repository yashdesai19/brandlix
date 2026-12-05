"use client";

import { Fragment, useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { submitBrief } from "@/app/(site)/contact/actions";
import { SITE, mailHref } from "@/config/site";
import { BUDGETS, NEEDS, TIMES } from "@/data/brief";
import { toast } from "@/lib/toast";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REVIEW = 4;
const SENT = 5;

/**
 * "Start a project" as a short guided brief: four steps, a review, then send.
 * Ported from contact.src.html; same steps, checks and brief text.
 *
 * - online (Supabase configured): "Send brief" stores it through a Server Action and shows a
 *   reference; sending from the visitor's email app stays available as a fallback.
 * - offline: exactly the approved behaviour, a pre-filled email plus a copy-the-text fallback.
 */
export function ProjectBrief({ online = false }: { online?: boolean }) {
  const [step, setStep] = useState(0);
  const [need, setNeed] = useState<string[]>([]);
  const [budget, setBudget] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [msg, setMsg] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, never shown to people
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [reference, setReference] = useState("");
  const [sending, startSending] = useTransition();

  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const copyRef = useRef<HTMLTextAreaElement>(null);
  const moved = useRef(false);
  const openedAt = useRef(0);
  useEffect(() => { openedAt.current = Date.now(); }, []);

  const services = NEEDS.filter((v) => need.includes(v)); // in on-screen order, as the original read them
  const brief: [string, string][] = [
    ["Services", services.join(", ")], ["Budget", budget], ["Timeline", time], ["Name", name.trim()], ["Email", email.trim()],
    ["Company", company.trim() || "—"], ["About the project", msg.trim() || "—"],
  ];
  const body = "New project brief (from brandlix website)\n\n" + brief.map(([k, v]) => `${k}: ${v}`).join("\n");
  const sendHref = `mailto:${SITE.email}?subject=${encodeURIComponent(SITE.subject + " — " + name.trim())}&body=${encodeURIComponent(body)}`;

  const check = (): string => {
    if (step === 0 && !need.length) return "Choose at least one option.";
    if (step === 1 && !budget) return "Choose a budget range.";
    if (step === 2 && !time) return "Choose a timeline.";
    if (step === 3) {
      if (!name.trim()) { nameRef.current?.focus(); return "Please add your name."; }
      if (!EMAIL.test(email.trim())) { emailRef.current?.focus(); return "Please add a valid email."; }
    }
    return "";
  };
  const next = () => {
    const e = check();
    if (e) return setError(e);
    setError("");
    setStep((s) => Math.min(s + 1, REVIEW));
  };
  const back = () => {
    if (step === 0 || step === SENT) return;
    setError("");
    setStep(step - 1);
  };

  const send = () => {
    setSendError("");
    startSending(async () => {
      const res = await submitBrief({
        services, budget, timeline: time, name: name.trim(), email: email.trim(), company: company.trim(), message: msg.trim(),
        website, elapsedMs: openedAt.current ? Date.now() - openedAt.current : 0,
      }).catch(() => ({ ok: false as const, message: "We couldn't send your brief just now." }));
      if (res.ok) {
        setReference(res.reference);
        setStep(SENT);
      } else {
        setSendError(res.message);
      }
    });
  };

  // after a step change: focus it, and bring the form back into view if its top has scrolled away
  useEffect(() => {
    if (!moved.current) { moved.current = true; return; }
    const f = formRef.current;
    if (!f) return;
    const el = f.querySelector<HTMLElement>(`.step[data-step="${step + 1}"]`);
    if (step >= REVIEW) el?.focus();
    else el?.querySelector("input")?.focus({ preventScroll: true });
    if (f.getBoundingClientRect().top < 0) f.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [step]);

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "TEXTAREA" && step < REVIEW) {
      e.preventDefault();
      next();
    }
  };
  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(body);
      toast("Brief copied");
    } catch {
      copyRef.current?.select();
    }
  };

  const cls = (n: number) => (n === step ? "step on" : "step");
  const reviewing = step === REVIEW;
  const sent = step === SENT;
  const copyFallback = (
    <div className="fallback">Email app didn&apos;t open? Copy the brief and send it to <a href={mailHref}>{SITE.email}</a>.<textarea id="fbtext" readOnly aria-label="Brief text to copy" ref={copyRef} value={reviewing ? body : ""} /><button type="button" className="btn ghost" id="copybrief" style={{ marginTop: 10 }} onClick={copyBrief}>Copy brief</button></div>
  );

  return (
    <form className="brief rv" id="brief" noValidate aria-labelledby="brief-title" ref={formRef} onKeyDown={onKeyDown} onSubmit={(e) => e.preventDefault()}>
      <div className="bhead"><p className="lab" id="brief-title"><b>Project brief</b><span id="stepn">{sent ? "Sent" : reviewing ? "Review" : `Step ${step + 1} of 4`}</span></p><div className="prog" aria-hidden="true"><i style={{ width: `${(Math.min(step + 1, 4) / 4) * 100}%` }}></i></div></div>
      <div className="steps">
        <fieldset className={cls(0)} data-step="1"><legend>What do you <em>need?</em></legend><p className="hint">Choose all that apply.</p>
          <div className="chips">
            {NEEDS.map((v) => <label key={v}><input type="checkbox" name="need" value={v} checked={need.includes(v)} onChange={(e) => setNeed((cur) => (e.target.checked ? [...cur, v] : cur.filter((x) => x !== v)))} /><span>{v}</span></label>)}
          </div></fieldset>
        <fieldset className={cls(1)} data-step="2"><legend>What&apos;s your <em>budget?</em></legend><p className="hint">A rough range helps us suggest the right scope. Every project is quoted individually.</p>
          <div className="chips">
            {BUDGETS.map((v) => <label key={v}><input type="radio" name="budget" value={v} checked={budget === v} onChange={() => setBudget(v)} /><span>{v}</span></label>)}
          </div></fieldset>
        <fieldset className={cls(2)} data-step="3"><legend>When do you need <em>it?</em></legend><p className="hint">Pick the closest option.</p>
          <div className="chips">
            {TIMES.map((v) => <label key={v}><input type="radio" name="time" value={v} checked={time === v} onChange={() => setTime(v)} /><span>{v}</span></label>)}
          </div></fieldset>
        <fieldset className={cls(3)} data-step="4"><legend>Tell us about <em>you.</em></legend><p className="hint">We&apos;ll use this only to reply to you.</p>
          <div className="fields">
            <label>Your name<input name="name" autoComplete="name" required ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} /></label><label>Email<input name="email" type="email" autoComplete="email" required ref={emailRef} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="w">Company or brand <small style={{ textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>(optional)</small><input name="company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} /></label>
            <label className="w">A few words about the project<textarea name="msg" placeholder="What are you building, and what should the brand feel like?" value={msg} onChange={(e) => setMsg(e.target.value)} /></label></div>
          {online && <div className="sr" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label></div>}
        </fieldset>
        {online ? (
          <div className={cls(REVIEW)} data-step="5" tabIndex={-1}><h2>Your <em>brief.</em></h2><p className="hint">Check it over, then send it to us.</p>
            <dl className="summary" id="sum">{reviewing && brief.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
            <button type="button" className="btn" id="send" onClick={send} disabled={sending} aria-busy={sending} style={sending ? { opacity: 0.6 } : undefined}>{sending ? "Sending…" : "Send brief"} <i></i></button>
            {sendError ? (
              <>
                <p className="err" role="alert">{sendError}</p>
                <div className="fallback">You can also <a href={reviewing ? sendHref : "#"}>send it from your email app</a>, or copy the brief and send it to <a href={mailHref}>{SITE.email}</a>.<textarea id="fbtext" readOnly aria-label="Brief text to copy" ref={copyRef} value={reviewing ? body : ""} /><button type="button" className="btn ghost" id="copybrief" style={{ marginTop: 10 }} onClick={copyBrief}>Copy brief</button></div>
              </>
            ) : (
              <p className="fallback">Prefer email? <a href={reviewing ? sendHref : "#"}>Send it from your email app</a> instead.</p>
            )}
          </div>
        ) : (
          <div className={cls(REVIEW)} data-step="5" tabIndex={-1}><h2>Your <em>brief.</em></h2><p className="hint">Check it over, then send. It opens your email app with everything filled in.</p>
            <dl className="summary" id="sum">{reviewing && brief.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
            <a className="btn" id="send" href={reviewing ? sendHref : "#"}>Send brief by email <i></i></a>
            {copyFallback}</div>
        )}
        {online && (
          <div className={`${cls(SENT)} sent`} data-step="6" tabIndex={-1}><h2>Brief <em>received.</em></h2><p className="hint">Thank you{name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ""}. {SITE.replyNote}</p>
            <dl className="summary"><dt>Reference</dt><dd>{reference}</dd><dt>Services</dt><dd>{services.join(", ")}</dd><dt>Reply to</dt><dd>{email.trim()}</dd></dl>
            <a className="btn ghost" href="/">Back to the homepage <i></i></a></div>
        )}
      </div>
      <p className="err" id="err" role="alert" style={{ padding: "0 clamp(20px,3vw,40px)" }}>{error}</p>
      <div className="bfoot" hidden={sent}><button type="button" className="back" id="back" disabled={step === 0} onClick={back}>← Back</button><button type="button" className="btn" id="nextb" hidden={reviewing} onClick={next}>Next <i></i></button></div>
    </form>
  );
}
