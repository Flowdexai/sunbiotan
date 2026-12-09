// Ruta de PRUEBA de la página de resultados (vídeos + fotos).
// Wrapper fino: todo vive en components/results/*. noindex, fuera del sitemap,
// sin canonical/hreflang y sin enlaces desde el sitio. Base en lib/results/config.ts.
// Contenido: public.results_items (lib/results/data.ts). revalidate = 60 como red de
// seguridad y revalidación inmediata desde /dashboard/resultados (lib/results/revalidate.ts).
// OJO: hoy todo app/[locale] se renderiza bajo demanda (el layout usa next-intl sin
// setRequestLocale), así que la página lee la tabla en cada request; ISR y
// revalidatePath quedan listos para cuando el árbol [locale] sea estático.
import type { Metadata } from 'next';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { ResultsPage } from '@/components/results/results-page';
import { resultsMetadata } from '@/components/results/metadata';
import { getResultsContent } from '@/lib/results/data';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return resultsMetadata(locale);
}

export default async function ResultadosTestPage() {
  const { videos, photos } = await getResultsContent();
  return (
    <>
      <Navbar forceOpaque />
      <ResultsPage videos={videos} photos={photos} />
      <Footer />
    </>
  );
}
