export const SUPPORT = {
  siteKey: "0x4AAAAAAHLPVFP5A1rlSk9U",
  endpoint: "https://formspree.io/f/xeakdrre",
  thanks: "Thank you for your feedback",
  after:
    "You can read the guides or return to the form if you need to write again.",
  back: "Back to the form",
  help: "Read the guides",
  send: "Send message",
  sending: "Sending…",
  limits: { name: 100, email: 254, subject: 160, message: 5000 },
  privacy:
    "Your name, email address, subject and message go to Formspree and to us so we can reply. Cloudflare Turnstile checks that the submission is from a person. Do not send passwords or private family messages.",
  unavailable:
    "The form is not available right now. Please use the email address above.",
  verification: "Complete the verification before sending.",
  verificationError:
    "Verification could not load. Refresh this page or use the email address above.",
  success:
    "Your message was accepted. We will reply to the email address you gave us.",
  failed:
    "Your message could not be confirmed. Please try again, or use the email address above.",
} as const;
