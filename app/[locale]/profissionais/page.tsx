// Landing pública del flujo profesional (formulario → presentación reservada).
// Wrapper fino: todo vive en components/pro/*. Indexable, con canonical y hreflang.
import type { Metadata } from 'next';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { ProLanding } from '@/components/pro/pro-landing';
import { proLandingMetadata } from '@/components/pro/metadata';

const FLOW = 'live' as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return proLandingMetadata(locale, FLOW);
}

export default function ProfissionaisPage() {
  return (
    <>
      <Navbar />
      <ProLanding flow={FLOW} />
      <Footer />
    </>
  );
}
