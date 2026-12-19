'use client';

// Presentación reservada. Fondos: oscuro (hero, comparativo, vídeo, cierre) y
// claro (conformidade, tratamento, sistema, rentabilidade), nunca dos contiguos iguales.
// Los claims viven en messages → ProPresentation.claims (fuera de la estructura).

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { m } from 'framer-motion';
import { ArrowRight, Check, ChevronDown, Phone, Play, Truck, ShieldCheck, GraduationCap } from 'lucide-react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AutoplayVideo } from '@/components/ui/autoplay-video';
import { SectionEyebrow } from '@/components/ui/section-eyebrow';
import { SHORT_VIDEO_SRC } from '@/components/sections/scroll-video';
import { CONTACT_PHONE } from '@/lib/contact';
import { ProNavbar } from './pro-navbar';
import { PRO_VISIT_URL, trackWhatsappInterest } from './track';
import { BG, CARD_HOVER, EASE, PRIMARY_BUTTON, PhoneLink, Reveal, SectionHeader } from './ui';

interface Item { title: string; text: string }
/** Beneficio del tratamiento; `extra` = línea aparte tipo etiqueta (p. ej. "Sem perfume · …"). */
interface Benefit extends Item { extra?: string }
interface Column { name: string; cells: string[] }
interface Figure { value: string; label: string }

export interface ProPresentationProps {
  /**
   * Primer nombre del lead, para el saludo. `null` = sin lead (flujo de prueba abierto,
   * PRO_PRESENTATION_OPEN_TEST): sin saludo y sin registrar visita ni clics.
   */
  firstName: string | null;
  /** wa.me con el mensaje prearmado (del lead, o el genérico del sitio si no hay lead). */
  whatsappUrl: string;
}

const SYSTEM_BAR_ICONS = [Truck, ShieldCheck, GraduationCap] as const;

/*
 * DECORATIVO — líneas finas del hero de la presentación. Bloque autocontenido: para
 * quitarlo basta con borrar este componente y su uso <HeroLines />.
 * Líneas rectas de 1 px (non-scaling-stroke) en dorado sunbiotan-300 (currentColor),
 * agrupadas a la derecha y en la esquina inferior izquierda; cada una se desvanece
 * hacia el centro con su propio linearGradient (opacidad máx.: dos a 0.32–0.34, el resto
 * 0.18–0.25; sin animación). En móvil solo quedan 3, en las franjas de padding.
 * Coordenadas pegadas a los bordes para no cruzar el bloque de texto (h1 ≤ 896 px centrado)
 * tampoco en anchos de 1024 px. Peor caso de contraste (texto sobre 950 + dorado al 35 %)
 * verificado en el script.
 */
const HERO_LINES = [
  // móvil + escritorio: esquina superior derecha (franja de la navbar / aire superior)
  { id: 'a', x1: 1440, y1: 30, x2: 1000, y2: 120, o: 0.22, mobile: true },
  // móvil + escritorio: esquina inferior izquierda, dos que se cruzan en la franja inferior
  { id: 'b', x1: 0, y1: 800, x2: 560, y2: 730, o: 0.34, mobile: true },
  { id: 'c', x1: 0, y1: 740, x2: 460, y2: 800, o: 0.18, mobile: true },
  // solo escritorio: costado derecho, inclinaciones distintas y cruzadas
  { id: 'd', x1: 1430, y1: 0, x2: 1290, y2: 800, o: 0.32, mobile: false },
  { id: 'e', x1: 1440, y1: 520, x2: 1120, y2: 800, o: 0.25, mobile: false },
  { id: 'f', x1: 0, y1: 470, x2: 330, y2: 800, o: 0.2, mobile: false },
] as const;

function HeroLines() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 z-0 h-full w-full pointer-events-none text-sunbiotan-300"
      viewBox="0 0 1440 800"
      preserveAspectRatio="none"
      fill="none"
    >
      <defs>
        {HERO_LINES.map((l) => (
          // Del extremo exterior (opacidad máx.) al interior (0): se desvanece hacia el centro.
          <linearGradient key={l.id} id={`${uid}-${l.id}`} gradientUnits="userSpaceOnUse" x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2}>
            <stop offset="0" stopColor="currentColor" stopOpacity={l.o} />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {HERO_LINES.map((l) => (
        <line
          key={l.id}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          stroke={`url(#${uid}-${l.id})`}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          className={l.mobile ? undefined : 'hidden md:block'}
        />
      ))}
    </svg>
  );
}

/** CTA de WhatsApp rastreado: el href real funciona aunque falle el beacon. */
function WhatsappCta({ href, label, className = '', tracked = true }: { href: string; label: string; className?: string; tracked?: boolean }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={tracked ? trackWhatsappInterest : undefined} className={`${PRIMARY_BUTTON} cursor-pointer ${className}`}>
      <FontAwesomeIcon icon={faWhatsapp} style={{ width: '18px', height: '18px' }} aria-hidden="true" />
      <span>{label}</span>
      <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={2.25} />
    </a>
  );
}

/**
 * Panel desplegable que SIEMPRE está en el HTML del servidor (lectores externos ven el
 * texto completo aunque esté cerrado). Cerrado: grid-rows 0fr + overflow-hidden, sin
 * display:none, `hidden` ni render condicional; `inert` + aria-hidden para que no reciba
 * foco ni lo lea un lector de pantalla. El espaciado va dentro del hijo para que cerrado
 * mida 0. Con prefers-reduced-motion abre/cierra sin transición.
 */
function Collapsible({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      aria-hidden={!open}
      className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/**
 * Tarjeta del tratamiento. Dos columnas: el número y una columna de contenido
 * (título, texto desplegable y toggle). El toggle comparte la sangría del título
 * por estructura y va empujado al fondo (mt-auto), así los "Ver mais" de una misma
 * fila quedan a la misma altura también cuando una se despliega y la fila crece.
 */
function BenefitCard({ item, index, centered }: { item: Benefit; index: number; centered: boolean }) {
  const t = useTranslations('ProPresentation');
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <Reveal
      as="li"
      delay={index * 0.04}
      className={`flex gap-4 bg-white border border-sunbiotan-200 rounded-2xl p-5 md:p-6 ${CARD_HOVER} ${
        // Impar: la última va sola en su fila, centrada y con EXACTAMENTE el ancho de una
        // columna. Ocupa las 2 columnas (2c + gap) y su ancho es 50 % − gap/2 = c, con el
        // gap real de la grilla en md+ (md:gap-4 = 1rem → 0.5rem).
        centered ? 'md:col-span-2 md:justify-self-center md:w-[calc(50%-0.5rem)]' : ''
      }`}
    >
      <span aria-hidden="true" className="font-display text-2xl leading-none text-sunbiotan-700 pt-1 w-8 shrink-0">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="flex-1 min-w-0 flex flex-col">
        <h3 className="font-display text-xl md:text-2xl leading-snug text-sunbiotan-900">{item.title}</h3>
        <Collapsible id={panelId} open={open}>
          <p className="pt-3 text-sm leading-relaxed text-sunbiotan-800">{item.text}</p>
          {item.extra && (
            <p className="pt-3 text-[11px] leading-relaxed tracking-[0.12em] uppercase font-semibold text-sunbiotan-700">{item.extra}</p>
          )}
        </Collapsible>
        <div className="mt-auto pt-3 flex">
          {/* Área táctil de 44 px (py-3.5 + línea de 16 px) compensada con -my-3.5: no mueve el layout. */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="-my-3.5 inline-flex min-h-11 cursor-pointer items-center gap-1 py-3.5 rounded-sm text-xs leading-4 tracking-[0.12em] uppercase font-medium text-sunbiotan-700 hover:text-sunbiotan-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sunbiotan-700"
          >
            {open ? t('showLess') : t('showMore')}
            <span className="sr-only">: {item.title}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>
    </Reveal>
  );
}

/** Comparativo sin etiquetas de fila: cada columna trae sus celdas en el mismo orden. */
function Comparison({ columns }: { columns: Column[] }) {
  const [tab, setTab] = useState(0);
  const tabsId = useId();
  const rowCount = Math.max(0, ...columns.map((c) => c.cells.length));
  const rowIndexes = Array.from({ length: rowCount }, (_, r) => r);
  return (
    <>
      {/* Móvil: tarjetas con pestañas */}
      <div className="md:hidden">
        <div role="tablist" className="grid grid-cols-3 gap-1 p-1 rounded-full border border-sunbiotan-700 mb-5">
          {columns.map((col, i) => (
            <button
              key={col.name}
              type="button"
              role="tab"
              id={`${tabsId}-tab-${i}`}
              aria-selected={tab === i}
              aria-controls={`${tabsId}-panel`}
              onClick={() => setTab(i)}
              className={`cursor-pointer px-2 py-2 rounded-full text-[12px] font-semibold tracking-wide transition-colors ${
                tab === i ? 'bg-sunbiotan-300 text-sunbiotan-950' : 'text-sunbiotan-100 hover:text-sunbiotan-50'
              }`}
            >
              {col.name}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id={`${tabsId}-panel`}
          aria-labelledby={`${tabsId}-tab-${tab}`}
          className={`rounded-2xl border p-5 space-y-4 ${tab === 0 ? 'border-sunbiotan-400 bg-sunbiotan-900' : 'border-sunbiotan-700'}`}
        >
          <ul className="space-y-4">
            {columns[tab]?.cells.map((cell) => (
              <li key={cell} className="text-sm leading-relaxed text-sunbiotan-100">{cell}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Desde md: tabla de 3 columnas, Sun BioTan® destacado */}
      <div className="hidden md:block max-w-6xl mx-auto">
        <table className="w-full table-fixed border-separate border-spacing-x-3">
          <caption className="sr-only">{columns.map((c) => c.name).join(' · ')}</caption>
          <thead>
            <tr>
              {columns.map((col, i) => (
                <th
                  key={col.name}
                  scope="col"
                  className={`text-left px-5 pt-5 pb-4 font-display text-2xl font-normal rounded-t-2xl ${
                    i === 0 ? 'bg-sunbiotan-900 text-sunbiotan-200 border-x border-t border-sunbiotan-400' : 'text-sunbiotan-100'
                  }`}
                >
                  {col.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowIndexes.map((r) => (
              <tr key={r}>
                {columns.map((col, i) => (
                  <td
                    key={col.name}
                    className={`align-top px-5 py-4 text-sm leading-relaxed border-t ${
                      i === 0
                        ? `bg-sunbiotan-900 text-sunbiotan-50 border-x border-sunbiotan-400 ${r === rowCount - 1 ? 'border-b rounded-b-2xl' : ''}`
                        : 'text-sunbiotan-200 border-sunbiotan-800'
                    }`}
                  >
                    {col.cells[r]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function ProPresentation({ firstName, whatsappUrl }: ProPresentationProps) {
  const t = useTranslations('ProPresentation');
  const heroKeys = t.raw('heroKeys') as string[];
  const qualityParagraphs = t.raw('qualityParagraphs') as string[];
  const benefits = t.raw('claims.benefits') as Benefit[];
  const comparison = t.raw('claims.comparison') as { columns: Column[] };
  const business = t.raw('claims.business') as string[];
  const system = t.raw('claims.system') as Item[];
  const systemBar = t.raw('claims.systemBar') as string[];
  const profit = t.raw('claims.profit') as Figure[];
  const roiRows = t.raw('claims.roiRows') as { label: string; value: string }[];

  // Registro de la visita (una vez por montaje; el servidor descarta repeticiones < 5 min).
  // Sin lead (prueba abierta) no se registra nada: ni visita ni clics.
  const tracked = firstName !== null;
  const visited = useRef(false);
  useEffect(() => {
    if (!tracked || visited.current) return;
    visited.current = true;
    void fetch(PRO_VISIT_URL, { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(() => {});
  }, [tracked]);

  return (
    <>
      <ProNavbar whatsappUrl={whatsappUrl} tracked={tracked} />

      <main>
        {/* 1. Hero — oscuro plano (sin imagen ni trama) + líneas decorativas finas */}
        <section id="inicio" className={`relative overflow-hidden ${BG.dark}`}>
          <HeroLines />
          {/*
            La navbar pro es fixed (h-16 / md:h-20), así que el padding superior incluye su
            altura más el aire real; el inferior es solo aire. Antes el pt "parecía" generoso
            porque la navbar se comía 64–80 px y el bloque quedaba corrido hacia abajo.
            pt-30 = 64 (navbar) + 56 de aire · md:pt-40 = 80 (navbar) + 80 de aire.
            Aire visible: arriba 56 / 80 px, abajo 72 / 112 px.
          */}
          <div className="relative z-10 container mx-auto px-4 sm:px-6 pt-30 pb-18 md:pt-40 md:pb-28 text-center">
            <m.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE }}
              className="flex flex-col items-center"
            >
              <SectionEyebrow tone="dark" className="mb-6 [&_p]:text-sunbiotan-100">{t('heroEyebrow')}</SectionEyebrow>
              {firstName !== null && (
                <p className="font-display text-[clamp(1.5rem,3.5vw,2.1rem)] leading-tight text-sunbiotan-300 mb-4">
                  {t('heroGreeting', { name: firstName })}
                </p>
              )}
              <p className="text-sm tracking-[0.12em] uppercase font-medium text-sunbiotan-200 mb-4">{t('heroKicker')}</p>
              <p className="font-display italic text-sunbiotan-300 text-lg md:text-2xl leading-snug text-balance max-w-2xl mb-6">{t('heroClaim')}</p>
              <h1 className="max-w-4xl font-display font-light leading-[1.08] tracking-tight text-balance text-[clamp(2rem,4.8vw,3.9rem)] text-sunbiotan-50 mb-6 md:mb-8">
                {t('heroLead')} <em className="italic text-sunbiotan-300">{t('heroAccent')}</em>
              </h1>
              <p className="text-base md:text-lg font-medium leading-relaxed text-sunbiotan-50 max-w-2xl mb-10 md:mb-12">
                {t('heroText')}
              </p>
              <ul className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-x-8 gap-y-3 max-w-full">
                {heroKeys.map((k) => (
                  <li key={k} className="flex max-w-full items-center justify-center gap-2 text-sm tracking-[0.08em] uppercase font-medium text-sunbiotan-100">
                    <Check className="h-4 w-4 shrink-0 text-sunbiotan-300" strokeWidth={2.25} aria-hidden="true" />
                    <span className="min-w-0">{k}</span>
                  </li>
                ))}
              </ul>
              {/* Secundario sin rastreo: ancla a #sistema (su scroll-mt compensa la navbar fija). */}
              <a
                href="#sistema"
                className="mt-10 md:mt-12 inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-6 py-3 rounded-full border-[1.5px] border-sunbiotan-300 text-sunbiotan-100 text-[13px] tracking-[0.12em] uppercase font-semibold transition-colors hover:bg-sunbiotan-300 hover:text-sunbiotan-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sunbiotan-300"
              >
                {t('heroSecondaryCta')}
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              </a>
            </m.div>
          </div>
        </section>

        {/* 2. Qualidade e conformidade — crema (fuera de la navbar) */}
        <section id="conformidade" className={`py-16 md:py-24 scroll-mt-16 md:scroll-mt-20 ${BG.cream}`}>
          <div className="container mx-auto px-4 sm:px-6">
            <div className="grid md:grid-cols-2 md:gap-16 items-start max-w-6xl mx-auto">
              {/* En md+ la columna del título no necesita el margen inferior del SectionHeader. */}
              <div className="md:*:mb-0">
                <SectionHeader tone="light" align="start" eyebrow={t('qualityEyebrow')} lead={t('qualityLead')} accent={t('qualityAccent')} />
              </div>
              <Reveal className="space-y-5 md:border-l md:border-sunbiotan-400 md:pl-10">
                {qualityParagraphs.map((p) => (
                  <p key={p} className="text-base md:text-lg leading-relaxed text-sunbiotan-900">{p}</p>
                ))}
              </Reveal>
            </div>
          </div>
        </section>

        {/* 3. O tratamento — arena */}
        <section id="tratamento" className={`py-16 md:py-24 scroll-mt-16 md:scroll-mt-20 ${BG.sand}`}>
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader tone="light" eyebrow={t('treatmentEyebrow')} lead={t('treatmentLead')} accent={t('treatmentAccent')} />
            <ul className="grid md:grid-cols-2 gap-3 md:gap-4 max-w-5xl mx-auto">
              {benefits.map((item, i) => (
                <BenefitCard
                  key={item.title}
                  item={item}
                  index={i}
                  centered={benefits.length % 2 === 1 && i === benefits.length - 1}
                />
              ))}
            </ul>
          </div>
        </section>

        {/* 4. Comparativo — oscuro */}
        <section id="comparativo" className={`py-16 md:py-24 scroll-mt-16 md:scroll-mt-20 ${BG.dark}`}>
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader tone="dark" eyebrow={t('comparisonEyebrow')} lead={t('comparisonLead')} accent={t('comparisonAccent')} />
            <Reveal>
              <Comparison columns={comparison.columns} />
            </Reveal>
          </div>
        </section>

        {/* 5. Sistema completo — crema */}
        <section id="sistema" className={`py-16 md:py-24 scroll-mt-16 md:scroll-mt-20 ${BG.cream}`}>
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader
              tone="light"
              eyebrow={t('systemEyebrow')}
              lead={t('systemLead')}
              accent={t('systemAccent')}
              intro={t('systemIntro')}
            />
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 max-w-6xl mx-auto">
              {system.map((item, i) => (
                <Reveal as="li" key={item.title} delay={i * 0.05} className={`flex flex-col bg-white border border-sunbiotan-200 rounded-2xl p-6 ${CARD_HOVER}`}>
                  <span className="block font-display text-3xl text-sunbiotan-700 mb-2">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="font-display text-2xl text-sunbiotan-900 mb-2">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-sunbiotan-800">{item.text}</p>
                </Reveal>
              ))}
            </ul>
            <Reveal className="mt-8 max-w-6xl mx-auto">
              <ul className="flex flex-col md:flex-row md:justify-center gap-3 md:gap-0 rounded-2xl bg-sunbiotan-950 px-6 py-5">
                {systemBar.map((label, i) => {
                  const Icon = SYSTEM_BAR_ICONS[i] ?? Check;
                  return (
                    <li
                      key={label}
                      className={`flex items-center gap-2.5 text-sm tracking-[0.08em] uppercase font-semibold text-sunbiotan-100 md:px-6 ${i > 0 ? 'md:border-l md:border-sunbiotan-700' : ''}`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-sunbiotan-300" strokeWidth={1.75} aria-hidden="true" />
                      {label}
                    </li>
                  );
                })}
              </ul>
            </Reveal>
          </div>
        </section>

        {/* 6. Vídeo — oscuro (gradiente) */}
        <section id="video" className={`py-16 md:py-24 scroll-mt-16 md:scroll-mt-20 ${BG.darkGradient}`}>
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader tone="dark" eyebrow={t('videoEyebrow')} lead={t('videoLead')} accent={t('videoAccent')} />
            <Reveal className="max-w-5xl mx-auto">
              <AutoplayVideo
                src={SHORT_VIDEO_SRC}
                clickHint={t('videoClickHint')}
                labels={{ mute: t('videoMute'), unmute: t('videoUnmute') }}
              />
              <div className="mt-6 flex justify-center">
                <Link
                  href="/video"
                  className="inline-flex items-center gap-2 text-sm tracking-[0.12em] uppercase font-semibold text-sunbiotan-200 hover:text-sunbiotan-50 underline underline-offset-4"
                >
                  <Play className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  {t('videoFull')}
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 7. Rentabilidade — arena */}
        <section id="rentabilidade" className={`py-16 md:py-24 scroll-mt-16 md:scroll-mt-20 ${BG.sand}`}>
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader tone="light" eyebrow={t('profitEyebrow')} lead={t('profitLead')} accent={t('profitAccent')} />
            <Reveal className="max-w-6xl mx-auto mb-12 md:mb-16 text-center">
              <h3 className="font-display text-2xl md:text-3xl text-sunbiotan-900 mb-5">{t('profitWhyTitle')}</h3>
              <ul className="flex flex-wrap justify-center gap-x-8 gap-y-3">
                {business.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-sm tracking-[0.08em] uppercase font-semibold text-sunbiotan-900">
                    <Check className="h-4 w-4 shrink-0 text-sunbiotan-700" strokeWidth={2.25} aria-hidden="true" />
                    {b}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal className="max-w-6xl mx-auto mb-5 text-center">
              <h3 className="font-display text-2xl md:text-3xl text-sunbiotan-900">{t('profitNumbersTitle')}</h3>
            </Reveal>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto">
              {profit.map((f, i) => (
                <Reveal as="li" key={f.label} delay={i * 0.05} className={`flex flex-col bg-white border border-sunbiotan-200 rounded-2xl p-6 text-center ${CARD_HOVER}`}>
                  {/* Desde lg el valor reserva 2 líneas (leading-tight = 1.25 → 2.5em) y las etiquetas quedan a la misma altura. */}
                  <span className="flex items-center justify-center font-display text-[clamp(1.9rem,4vw,2.6rem)] leading-tight text-sunbiotan-900 mb-2 lg:min-h-[2.5em]">{f.value}</span>
                  <span className="block text-xs tracking-[0.1em] uppercase font-medium leading-snug text-sunbiotan-800">{f.label}</span>
                </Reveal>
              ))}
            </ul>
            {/* Simulación: ROI de una recarga (oscura) + facturación en una hora (clara). */}
            <div className="grid lg:grid-cols-2 gap-4 md:gap-6 max-w-6xl mx-auto mt-12 md:mt-16">
              <Reveal className="flex flex-col rounded-2xl bg-sunbiotan-950 p-6 md:p-8">
                <h3 className="font-display text-2xl md:text-3xl leading-snug text-sunbiotan-50">{t('roiTitle')}</h3>
                <p className="mt-6 text-xs tracking-[0.16em] uppercase font-semibold text-sunbiotan-200">{t('roiLabel')}</p>
                <p className="font-display text-[clamp(3rem,8vw,4.5rem)] leading-none text-sunbiotan-300 mt-2">{t('roiValue')}</p>
                <p className="mt-3 text-sm tabular-nums text-sunbiotan-200">{t('roiFormula')}</p>
                <dl className="mt-6 border-t border-sunbiotan-800">
                  {roiRows.map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 py-3 border-b border-sunbiotan-800">
                      <dt className="text-sm text-sunbiotan-200">{row.label}</dt>
                      <dd className="text-base font-semibold tabular-nums whitespace-nowrap text-sunbiotan-50">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 text-xs leading-relaxed text-sunbiotan-200">{t('roiNote')}</p>
              </Reveal>
              <Reveal delay={0.05} className="flex flex-col justify-center rounded-2xl bg-white border border-sunbiotan-300 p-6 md:p-8">
                <p className="font-display text-[clamp(3rem,8vw,4.5rem)] leading-none text-sunbiotan-900">{t('hourValue')}</p>
                <p className="mt-3 text-sm tracking-[0.12em] uppercase font-semibold text-sunbiotan-800">{t('hourLabel')}</p>
                <p className="mt-5 text-sm md:text-base leading-relaxed text-sunbiotan-800">{t('hourText')}</p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 8. Cierre — oscuro (gradiente) */}
        <section id="oferta" className={`py-16 md:py-24 ${BG.darkGradient}`}>
          <div className="container mx-auto px-4 sm:px-6 text-center">
            <SectionHeader
              tone="dark"
              eyebrow={t('closingEyebrow')}
              lead={t('closingLead')}
              accent={t('closingAccent')}
              intro={t('closingText')}
            />
            <Reveal className="flex flex-col items-center gap-6">
              <WhatsappCta href={whatsappUrl} label={t('closingCta')} tracked={tracked} />
              <p className="flex items-center gap-2 text-sm text-sunbiotan-200">
                <Phone className="h-4 w-4 text-sunbiotan-300" strokeWidth={1.75} aria-hidden="true" />
                {t('closingPhone')}:{' '}
                <PhoneLink display={CONTACT_PHONE.display} className="font-semibold text-sunbiotan-50" />
              </p>
            </Reveal>
          </div>
        </section>
      </main>

      <ProFooter />
    </>
  );
}

/** Pie compacto de la presentación: sin enlaces al portal ni a "Área Profissional". */
function ProFooter() {
  const t = useTranslations('Footer');
  return (
    <footer className="bg-sunbiotan-950 border-t border-sunbiotan-800 py-10">
      <div className="container mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6 text-sm text-sunbiotan-300">
        <Image src="/images/logo-sunbiotan.jpg" alt="Sunbiotan" width={130} height={40} className="h-9 w-auto object-contain" />
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <a href="mailto:info@sunbiotan.pt" className="hover:text-sunbiotan-100">info@sunbiotan.pt</a>
          <PhoneLink display={CONTACT_PHONE.display} className="hover:text-sunbiotan-100" />
          <Link href="/privacidade" className="hover:text-sunbiotan-100">{t('privacy')}</Link>
          <Link href="/cookies" className="hover:text-sunbiotan-100">{t('cookies')}</Link>
          <a href="https://www.livroreclamacoes.pt/Inicio/" target="_blank" rel="noopener noreferrer" className="hover:text-sunbiotan-100">
            {t('complaintsBook')}
          </a>
        </div>
      </div>
    </footer>
  );
}
