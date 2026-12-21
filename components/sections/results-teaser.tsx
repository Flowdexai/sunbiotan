'use client';

// Home: acceso a la página de resultados (vídeos + fotos). Oscuro (gradiente)
// entre "El proceso" (arena) y "Dónde hacerlo" (crema). Sin rastreo.

import { m } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { SectionEyebrow } from '@/components/ui/section-eyebrow';
import { SectionHeading } from '@/components/ui/section-heading';
import { RESULTS_BASE } from '@/lib/results/config';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const VP = { once: false, amount: 0.1 };

export function ResultsTeaser() {
  const t = useTranslations('ResultsTeaser');

  return (
    <section className="py-16 md:py-28 bg-gradient-to-br from-sunbiotan-950 to-sunbiotan-900 relative overflow-hidden">
      <div className="container mx-auto px-6 relative">
        <m.div
          initial={{ opacity: 0, y: 16, filter: 'blur(3px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={VP}
          transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
          className="text-center max-w-3xl mx-auto mb-10 md:mb-14"
        >
          <SectionEyebrow tone="dark" className="mb-4">
            {t('eyebrow')}
          </SectionEyebrow>
          <SectionHeading
            tone="dark"
            lead={t('lead')}
            accent={t('accent')}
            className="text-[clamp(2.3rem,5vw,4rem)]"
          />
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 16, filter: 'blur(3px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={VP}
          transition={{ duration: 0.7, delay: 0.25, ease: EASE }}
          className="max-w-3xl mx-auto rounded-2xl border border-sunbiotan-300/30 bg-white/5 p-6 md:p-10 text-center"
        >
          <p className="text-base md:text-lg leading-relaxed text-sunbiotan-100 mb-8">{t('text')}</p>
          <Link
            href={RESULTS_BASE}
            className="group inline-flex items-center justify-center gap-2.5 px-7 md:px-9 py-3.5 md:py-4 bg-gradient-to-r from-[#e8cf9c] to-sunbiotan-400 hover:from-[#f0dcae] hover:to-[#dcc395] text-sunbiotan-950 text-[13px] md:text-sm leading-snug tracking-[0.12em] uppercase font-bold text-center rounded-full transition-all duration-300 shadow-xl shadow-black/30 hover:scale-[1.03] cursor-pointer"
          >
            <span>{t('cta')}</span>
            <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </m.div>
      </div>
    </section>
  );
}
