import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WhatsAppFloat } from './components/common/WhatsAppFloat';
import { CrmDashboard } from './components/crm/CrmDashboard';
import { AboutPage } from './components/public/AboutPage';
import { BookingPage } from './components/public/BookingPage';
import { ContactPage } from './components/public/ContactPage';
import { Footer } from './components/public/Footer';
import { GalleryPage } from './components/public/GalleryPage';
import { HomePage } from './components/public/HomePage';
import { Navbar } from './components/public/Navbar';
import { ServiceDetailPage, ServicesIndexPage } from './components/public/ServicesPages';
import { StudioProvider, useStudio } from './context/StudioContext';

function AppRouter() {
  const { currentPath } = useStudio();
  const normalized = currentPath.length > 1 ? currentPath.replace(/\/+$/, '') : '/';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [normalized]);

  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return <CrmDashboard />;
  }

  let content: React.ReactNode;
  if (normalized === '/services') {
    content = <ServicesIndexPage />;
  } else if (normalized.startsWith('/services/')) {
    const slug = normalized.replace('/services/', '').split('/')[0];
    content = <ServiceDetailPage slug={slug} />;
  } else if (normalized === '/about') {
    content = <AboutPage />;
  } else if (normalized === '/gallery') {
    content = <GalleryPage />;
  } else if (normalized === '/contact') {
    content = <ContactPage />;
  } else if (normalized === '/book') {
    content = <BookingPage />;
  } else {
    content = <HomePage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#080808] text-white">
      <Navbar />
      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={normalized}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <WhatsAppFloat />
    </div>
  );
}

export default function App() {
  const [mapsQuotaError, setMapsQuotaError] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaError(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <ErrorBoundary>
      {mapsQuotaError && (
        <div
          className="no-print sticky top-0 z-50 flex items-center justify-between gap-4 border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="alert"
        >
          <span>
            Google Maps Platform quota reached for this preview key. Add your own key in the
            Secrets panel or try again later.
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaError(false)}
            className="rounded px-2 py-1 text-xs font-medium hover:bg-amber-200 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      <MotionConfig reducedMotion="user">
        <StudioProvider>
          <AppRouter />
        </StudioProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
