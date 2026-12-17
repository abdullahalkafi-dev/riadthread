'use client';

import { useCallback, useState, type FormEvent } from 'react';
import { CityField } from './CityField';
import { Field } from './fields';
import { SentPanel, type SentDetails } from './SentPanel';
import { Turnstile, useTurnstileEnabled } from './Turnstile';
import { EMPTY_CONTACT, useEnquirySubmission, type ContactValues } from './useEnquirySubmission';

/**
 * A short message form for the contact page. It goes through the same enquiry
 * system as the rest of the site, without attaching the visitor's list.
 */
export function ContactForm() {
  const { submit, errors, formError, pending, reference, emailed, reset } = useEnquirySubmission();
  const [sent, setSent] = useState<SentDetails | null>(null);
  const [values, setValues] = useState<ContactValues>(EMPTY_CONTACT);
  const [honeypot, setHoneypot] = useState('');
  const [token, setToken] = useState('');
  const [widgetKey, setWidgetKey] = useState(0);
  const turnstileEnabled = useTurnstileEnabled();

  const set = (key: keyof ContactValues) => (value: string) => setValues((v) => ({ ...v, [key]: value }));
  const onToken = useCallback((t: string) => setToken(t), []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSent({ name: values.name, email: values.email, phone: values.phone, styles: [] });
    const ok = await submit({ entryPoint: 'contact_page', values, items: [], turnstileToken: token, honeypot });
    if (ok) setValues(EMPTY_CONTACT);
    else if (turnstileEnabled) {
      // A check token works once; ask for a fresh one before the next try.
      setToken('');
      setWidgetKey((k) => k + 1);
    }
  }

  const card = 'rounded-lg border border-sand-300 bg-white p-6 sm:p-9';

  if (reference) {
    return <SentPanel reference={reference} details={sent} emailed={emailed} look="card" onAnother={reset} />;
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="message-heading" className={`${card} relative`}>
      <h2 id="message-heading" className="font-display text-3xl">
        Leave a message
      </h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field label="Your name" required autoComplete="name" value={values.name} onChange={set('name')} error={errors['contact.name']} />
        <Field label="Shop or business name" required autoComplete="organization" value={values.business} onChange={set('business')} error={errors['contact.business']} />
        <Field label="Email" required type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors['contact.email']} />
        <Field label="Phone / WhatsApp" required type="tel" autoComplete="tel" value={values.phone} onChange={set('phone')} error={errors['contact.phone']} />
        <CityField className="sm:col-span-2" value={values.city} onChange={set('city')} error={errors['contact.city']} />
      </div>
      <Field className="mt-5" label="Message" required rows={4} value={values.message} onChange={set('message')} error={errors.message} />
      {turnstileEnabled && (
        <div className="mt-5">
          <Turnstile key={widgetKey} onToken={onToken} />
        </div>
      )}
      {formError && (
        <p role="alert" className="mt-5 rounded-xl bg-terracotta-500/10 px-4 py-3 text-sm text-terracotta-700">
          {formError}
        </p>
      )}
      {/* Hidden trap for bots: people never see it or tab to it. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input name="rt-extra" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>
      <button type="submit" disabled={pending} className="btn-terra mt-6 w-full rounded-full py-4 text-[15px] disabled:opacity-60">
        {pending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
