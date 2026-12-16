import { useState } from 'react';
import { ContactSection } from '@/components/ContactSection';
import { ErpSpotlight } from '@/components/ErpSpotlight';
import { Footer } from '@/components/Footer';
import { HeroSection } from '@/components/HeroSection';
import { ManifestoSection } from '@/components/ManifestoSection';
import { Navbar } from '@/components/Navbar';
import { ProcessSection } from '@/components/ProcessSection';
import {
  SolutionsShowcase,
  type SolutionId,
} from '@/components/SolutionsShowcase';

export function App() {
  const [contactTopic, setContactTopic] = useState<SolutionId>('custom');

  function handleErpWaitlist() {
    setContactTopic('erp');
    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="relative bg-black text-zinc-950">
      <a
        href="#manifiesto"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[4px] focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-black focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>
      <Navbar />

      {/* Hero fijo en negro absoluto */}
      <HeroSection />

      {/* Lámina editorial blanca que asciende limpiamente sobre el Hero */}
      <main className="relative z-20 rounded-t-[22px] bg-white shadow-[0_-24px_70px_rgba(0,0,0,0.65)] sm:rounded-t-[32px]">
        <ManifestoSection />
        <SolutionsShowcase onSelectTopic={setContactTopic} />
        <ProcessSection />
        <ErpSpotlight onJoinWaitlist={handleErpWaitlist} />
        <ContactSection
          selectedTopic={contactTopic}
          onSelectTopic={setContactTopic}
        />
        <Footer />
      </main>
    </div>
  );
}
