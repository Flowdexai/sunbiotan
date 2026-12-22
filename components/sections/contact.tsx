'use client';

import { useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { Mail, Phone, Send, Loader2, CheckCircle } from 'lucide-react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faInstagram, faFacebook } from '@fortawesome/free-brands-svg-icons';
import { useTranslations } from 'next-intl';
import { CONTACT_PHONE, CONTACT_TEL_HREF } from '@/lib/contact';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const VP = { once: false, amount: 0.15 };

interface FormState {
  name: string;
  email: string;
  phone: string;
  message: string;
}

const INITIAL: FormState = { name: '', email: '', phone: '', message: '' };

export function Contact() {
  const t = useTranslations('Contact');
  const [form, setForm] = useState<FormState>(INITIAL);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Anti-spam: honeypot + tiempo mínimo con el formulario abierto.
  const [hpUrl, setHpUrl] = useState('');
  const mountedAt = useRef(0);
  useEffect(() => { mountedAt.current = Date.now(); }, []);

  const contactInfo = [
    { isFa: false as const, icon: Mail, label: t('contactEmail'), value: 'info@sunbiotan.pt', href: 'mailto:info@sunbiotan.pt' },
    { isFa: false as const, icon: Phone, label: t('contactPhone'), value: CONTACT_PHONE.display, href: CONTACT_TEL_HREF },
    { isFa: true as const, icon: faInstagram, label: t('contactInstagram'), value: '@sunbiotan', href: 'https://instagram.com/sunbiotan' },
    { isFa: true as const, icon: faFacebook, label: t('contactFacebook'), value: 'Sunbiotan', href: 'https://www.facebook.com/sunbiotan.eu' },
  ];

  function handleChange(field: keyof FormState, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
    setError(null);
  }

  async function handleSubmit() {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.message.trim()) {
      setError(t('errorRequired'));
      return;
    }

    setSending(true);
    setError(null);

    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, hp_url: hpUrl, elapsed_ms: Date.now() - mountedAt.current }),
    });

    setSending(false);

    if (!res.ok) {
      setError(t('errorSend'));
      return;
    }

    const data = await res.json().catch(() => ({}));

    setSuccess(true);
    setForm(INITIAL);

    // Envío descartado por el anti-spam: se muestra éxito pero no se mide conversión.
    if (data?.discarded) return;

    // Google solo existe con consentimiento (components/analytics/google-tags.tsx).
    if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
      (window as any).gtag('event', 'conversion', {
        send_to: 'AW-18244892935/zmTLCNSP_8AcEIfy6_tD',
      });
    }
  }

  return (
    <section id="contacto" className="py-16 md:py-28 relative overflow-hidden bg-[#fdfbf7]">
      <div
        aria-hidden="true"
        className="absolute -top-8 right-0 font-display font-light text-[32vw] leading-none text-sunbiotan-200/30 pointer-events-none select-none tracking-tighter pr-4"
        style={{ lineHeight: 0.85 }}
      >
        C
      </div>

      <div className="container mx-auto px-6">
        <m.div
          initial={{ opacity: 0, y: 14, filter: 'blur(3px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={VP}
          transition={{ duration: 0.7, ease: EASE }}
          className="text-center mb-16"
        >
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="h-px w-8 bg-sunbiotan-400/50" />
            <p className="text-[11px] tracking-[0.45em] uppercase text-sunbiotan-700 font-medium">
              {t('eyebrow')}
            </p>
            <div className="h-px w-8 bg-sunbiotan-400/50" />
          </div>
          <h2 className="font-display font-light text-6xl text-sunbiotan-900 leading-[1.05] tracking-tight">
            {/* Sin espacio tras un guion final ("Contactez-" + "nous" → "Contactez-nous"). */}
            {t('headline')}{t('headline').endsWith('-') ? '' : ' '}
            <em className="italic text-sunbiotan-600">{t('headlineItalic')}</em>
          </h2>
          <p className="mt-4 text-sunbiotan-800 font-light text-base max-w-lg mx-auto leading-relaxed">
            {t('subtitle')}
          </p>
        </m.div>

        <div className="grid lg:grid-cols-2 gap-16 max-w-5xl mx-auto items-start">

          <m.div
            initial={{ opacity: 0, x: -16, filter: 'blur(3px)' }}
            whileInView={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            viewport={VP}
            transition={{ duration: 0.75, delay: 0.1, ease: EASE }}
            className="space-y-4"
          >
            {success ? (
              <m.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center gap-4 py-16 text-center"
              >
                <CheckCircle className="h-12 w-12 text-sunbiotan-600" strokeWidth={1} />
                <h3 className="font-display font-light text-2xl text-sunbiotan-900">
                  {t('successTitle')}
                </h3>
                <p className="text-sunbiotan-700 font-light text-sm">
                  {t('successSub')}
                </p>
                <button
                  onClick={() => setSuccess(false)}
                  className="mt-2 text-xs tracking-[0.18em] uppercase text-sunbiotan-700 hover:text-sunbiotan-900 transition-colors underline underline-offset-4"
                >
                  {t('sendAnother')}
                </button>
              </m.div>
            ) : (
              <>
                <div aria-hidden="true" className="absolute -left-[10000px] top-auto w-px h-px overflow-hidden">
                  <label>
                    Website
                    <input
                      type="text"
                      name="hp_url"
                      tabIndex={-1}
                      autoComplete="off"
                      value={hpUrl}
                      onChange={e => setHpUrl(e.target.value)}
                    />
                  </label>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs tracking-[0.15em] uppercase text-sunbiotan-700 font-medium">
                      {t('labelName')}
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={e => handleChange('name', e.target.value)}
                      placeholder={t('placeholderName')}
                      className="w-full px-4 py-3 bg-white border border-sunbiotan-600 rounded-xl text-sm text-sunbiotan-900 placeholder:text-sunbiotan-700 focus:outline-none focus:ring-2 focus:ring-sunbiotan-400/30 focus:border-sunbiotan-800 transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs tracking-[0.15em] uppercase text-sunbiotan-700 font-medium">
                      {t('labelEmail')}
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={e => handleChange('email', e.target.value)}
                      placeholder={t('placeholderEmail')}
                      className="w-full px-4 py-3 bg-white border border-sunbiotan-600 rounded-xl text-sm text-sunbiotan-900 placeholder:text-sunbiotan-700 focus:outline-none focus:ring-2 focus:ring-sunbiotan-400/30 focus:border-sunbiotan-800 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs tracking-[0.15em] uppercase text-sunbiotan-700 font-medium">
                    {t('labelPhone')} <span className="text-sunbiotan-600">*</span>
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={e => handleChange('phone', e.target.value)}
                    placeholder={t('placeholderPhone')}
                    className="w-full px-4 py-3 bg-white border border-sunbiotan-600 rounded-xl text-sm text-sunbiotan-900 placeholder:text-sunbiotan-700 focus:outline-none focus:ring-2 focus:ring-sunbiotan-400/30 focus:border-sunbiotan-800 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs tracking-[0.15em] uppercase text-sunbiotan-700 font-medium">
                    {t('labelMessage')}
                  </label>
                  <textarea
                    value={form.message}
                    onChange={e => handleChange('message', e.target.value)}
                    placeholder={t('placeholderMessage')}
                    rows={5}
                    className="w-full px-4 py-3 bg-white border border-sunbiotan-600 rounded-xl text-sm text-sunbiotan-900 placeholder:text-sunbiotan-700 focus:outline-none focus:ring-2 focus:ring-sunbiotan-400/30 focus:border-sunbiotan-800 transition-all resize-none"
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-700 bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>
                )}

                <button
                  onClick={handleSubmit}
                  disabled={sending}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-gradient-to-r from-[#e8cf9c] to-sunbiotan-400 hover:from-[#f0dcae] hover:to-[#dcc395] border border-sunbiotan-700 text-sunbiotan-950 text-[13px] tracking-[0.14em] uppercase font-bold rounded-full transition-all duration-300 shadow-lg hover:shadow-sunbiotan-400/20 hover:scale-[1.02] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" strokeWidth={1.5} />
                  )}
                  {sending ? t('sending') : t('send')}
                </button>
              </>
            )}
          </m.div>

          <m.div
            initial={{ opacity: 0, x: 16, filter: 'blur(3px)' }}
            whileInView={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            viewport={VP}
            transition={{ duration: 0.75, delay: 0.2, ease: EASE }}
            className="space-y-8 lg:pt-8 lg:pl-8"
          >
            {contactInfo.map((item, i) => (
              <m.a
                key={item.label}
                href={item.href}
                target={item.href.startsWith('http') ? '_blank' : undefined}
                rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                initial={{ opacity: 0, x: 12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={VP}
                transition={{ duration: 0.5, delay: 0.2 + i * 0.08, ease: EASE }}
                className="flex items-center gap-5 group"
              >
                <div className="flex-shrink-0 w-14 h-14 border border-sunbiotan-200 rounded-2xl flex items-center justify-center group-hover:border-sunbiotan-400 group-hover:bg-sunbiotan-50 transition-all duration-300">
                  {item.isFa ? (
                    <FontAwesomeIcon icon={item.icon} style={{ width: '24px', height: '24px' }} className="text-sunbiotan-600" />
                  ) : (
                    <item.icon className="h-6 w-6 text-sunbiotan-600" strokeWidth={1.5} />
                  )}
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.2em] uppercase text-sunbiotan-700 font-medium mb-1">
                    {item.label}
                  </p>
                  <p className="text-base text-sunbiotan-800 group-hover:text-sunbiotan-600 transition-colors font-light">
                    {item.value}
                  </p>
                </div>
              </m.a>
            ))}
          </m.div>

        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-sunbiotan-300/40 to-transparent" />
    </section>
  );
}
