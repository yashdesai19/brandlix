/**
 * BRANDLIX SITE SETTINGS: one place for every page.
 *
 * Replaces the three separate BRANDLIX_CONFIG blocks that the original HTML pages each carried
 * (FILE-DECISIONS C4). Leave a field empty until the owner confirms it: empty fields stay hidden.
 * Never invent contact details.
 */
export interface SiteConfig {
  /** Contact email used for every email link, the footer, the Contact brief and the 3D business card. */
  email: string;
  /** Subject line for email links. */
  subject: string;
  /** "We reply within…" text. */
  replyNote: string;
  phone: string;
  /** International format, e.g. +91 98765 43210. */
  whatsapp: string;
  address: string;
  hours: string;
  socials: { instagram: string; behance: string; linkedin: string };
}

export const SITE: SiteConfig = {
  email: "brandlix55@gmail.com", // confirmed by the owner, 5 Dec 2026
  subject: "New project enquiry",
  replyNote: "We reply within two working days.",
  phone: "+91 87803 27059",
  whatsapp: "+91 87803 27059",
  address: "",
  hours: "",
  socials: { instagram: "", behance: "", linkedin: "" },
};

/** mailto: link with the standard subject (the original `data-mail` links). */
export const mailHref = `mailto:${SITE.email}?subject=${encodeURIComponent(SITE.subject)}`;

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** wa.me expects digits only (no "+", spaces or dashes). */
export const whatsappHref = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}`;
