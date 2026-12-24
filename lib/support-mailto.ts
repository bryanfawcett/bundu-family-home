import { siteConfig } from "@/lib/data/site";

export interface SupportMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/**
 * The support form as an email in the visitor's own email app. This site has
 * no mail backend, so it must never claim that it sent the message itself.
 */
export function buildSupportMailto({
  name,
  email,
  subject,
  message,
}: SupportMessage): string {
  const body = `${message}\n\n${name}\n${email}`;
  return `mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
