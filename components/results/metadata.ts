// Metadata de la página de resultados: indexable, con canonical y hreflang
// propios (mismo helper que el resto de páginas públicas).
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildAlternates, localizedHref, OG_IMAGE } from '@/lib/seo';
import { RESULTS_BASE } from '@/lib/results/config';

export async function resultsMetadata(locale: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'ResultsPage' });
  const title = t('metaTitle');
  const description = t('metaDescription');
  return {
    title,
    description,
    alternates: buildAlternates(locale, RESULTS_BASE),
    openGraph: { title, description, url: localizedHref(locale, RESULTS_BASE), images: [OG_IMAGE] },
    twitter: { title, description, card: 'summary', images: [OG_IMAGE.url] },
  };
}
