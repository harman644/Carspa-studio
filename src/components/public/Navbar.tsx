import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { CarsPaaLogo } from '../common/CarsPaaLogo';

export const Navbar: React.FC = () => {
  const { currentPath, navigate, isStaff } = useStudio();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isHomeTop = currentPath === '/' && !scrolled && !mobileOpen;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 28);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { label: 'Services', path: '/services' },
    { label: 'Gallery', path: '/gallery' },
    { label: 'About', path: '/about' },
    { label: 'Contact', path: '/contact' },
    { label: isStaff ? 'CRM Data' : 'CRM Portal', path: isStaff ? '/admin/data' : '/admin' },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header
      className={`no-print sticky top-0 z-40 transition-all duration-300 border-b ${
        isHomeTop
          ? 'bg-gradient-to-b from-[#080808]/80 via-[#080808]/35 to-transparent border-transparent'
          : 'bg-[#080808]/95 backdrop-blur-md border-white/10 shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleNav('/')}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#F5BD12] rounded-lg cursor-pointer shrink-0"
        >
          <CarsPaaLogo size="sm" showWordmark />
        </motion.button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#A5A5A5]"
        >
          {navItems.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path === '/services' && currentPath.startsWith('/services/'));
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`group relative whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 cursor-pointer ${
                  active ? 'text-white' : 'hover:text-white'
                }`}
              >
                {item.label}
                {active ? (
                  <motion.span
                    layoutId="navbar-active-indicator"
                    transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F5BD12] rounded-full"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F5BD12]/60 rounded-full origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-200"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleNav('/book')}
            className="btn-gold-glow hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book Appointment
          </motion.button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2.5 rounded-lg border border-white/15 text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden overflow-hidden bg-[#151515]/98 backdrop-blur-md border-t border-white/10"
          >
            <div className="px-5 py-5 space-y-1.5">
              <motion.button
                type="button"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18, delay: 0.02 }}
                onClick={() => handleNav('/')}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  currentPath === '/' ? 'text-[#F5BD12] bg-white/5' : 'text-white hover:bg-white/5'
                }`}
              >
                Home
              </motion.button>
              {navItems.map((item, idx) => (
                <motion.button
                  key={item.path}
                  type="button"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.18, delay: 0.05 + idx * 0.03 }}
                  onClick={() => handleNav(item.path)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    currentPath === item.path
                      ? 'text-[#F5BD12] bg-white/5'
                      : 'text-[#A5A5A5] hover:text-white hover:bg-white/5'
                  }`}
                >
                  {item.label}
                </motion.button>
              ))}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: 0.18 }}
                className="pt-2"
              >
                <button
                  type="button"
                  onClick={() => handleNav('/book')}
                  className="btn-gold-glow w-full py-3 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] cursor-pointer"
                >
                  Book Appointment
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
