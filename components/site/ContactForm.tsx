"use client";

// The contact form. Posts JSON to /api/_site/contact (real Worker storage in
// the D1 bound as DB) and reports every state in place: sending, sent,
// provider error, network error. On failure the message stays in the form.
// All words come from lib/ui-strings.ts via props.

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import type { ContactFormStrings } from "../../lib/ui-strings";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ContactState = "" | "sending" | "sent" | "invalid" | "error" | "network";

export function ContactForm({ strings, path }: { strings: ContactFormStrings; path: string }) {
  const [state, setState] = useState<ContactState>("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const busy = state === "sending";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!EMAIL.test(email)) {
      setState("invalid");
      emailRef.current?.focus();
      return;
    }
    setState("sending");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, path }),
      });
      if (response.ok) {
        setState("sent");
        setName("");
        setEmail("");
        setMessage("");
      } else {
        setState("error");
      }
    } catch {
      setState("network");
    }
  }

  const statusText =
    state === "sending" ? strings.statusSending
    : state === "sent" ? strings.statusSent
    : state === "invalid" ? strings.emailInvalid
    : state === "error" ? strings.statusError
    : state === "network" ? strings.statusNetwork
    : "";

  return (
    <form className="ss-contact-form" data-shipsite-contact={path} onSubmit={onSubmit} noValidate>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-name">{strings.nameLabel}</label>
        <div className="ss-field-control">
          <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={120}
            placeholder={strings.namePlaceholder} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-email">{strings.emailLabel}</label>
        <div className="ss-field-control">
          <input ref={emailRef} id="contact-email" name="email" type="email" autoComplete="email" required maxLength={254}
            placeholder={strings.emailPlaceholder} aria-invalid={state === "invalid" || undefined}
            aria-describedby={state === "invalid" ? "contact-status" : undefined}
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-message">{strings.messageLabel}</label>
        <div className="ss-field-control">
          <textarea id="contact-message" name="message" required maxLength={5000} rows={7}
            placeholder={strings.messagePlaceholder} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
      </div>
      <div className="ss-action">
        <button type="submit" className="ss-primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? strings.sendBusy : strings.sendAction}
        </button>
      </div>
      <p className="ss-status" data-shipsite-status={state || "empty"} data-kind={state === "sent" ? "ok" : state === "" || undefined ? "info" : "bad"} role="status" aria-live="polite">
        {statusText || "\u00a0"}
      </p>
    </form>
  );
}
