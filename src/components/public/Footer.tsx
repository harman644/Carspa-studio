import React from 'react';
import { motion } from 'motion/react';
import { Clock, Facebook, Instagram, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { CarsPaaLogo } from '../common/CarsPaaLogo';

export const Footer: React.FC = () => {
  const { settings, services, navigate } = useStudio();

  return (
    <footer className="no-print bg-[#080808] border-t border-white/10 text-[#A5A5A5]">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10"
      >
        <div className="space-y-4">
          <CarsPaaLogo size="md" showWordmark showTagline />
          <p className="text-sm leading-relaxed text-[#A5A5A5] max-w-xs">
            Luxury automotive detailing, paint correction, self-healing PPF, and ceramic surface
            protection engineered inside climate-controlled bays.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-medium">
            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-white hover:text-[#F5BD12] transition-colors whitespace-nowrap"
              >
                <Instagram className="w-3.5 h-3.5" />
                Instagram
              </a>
            )}
            {settings.facebookUrl && (
              <a
                href={settings.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-white hover:text-[#F5BD12] transition-colors whitespace-nowrap"
              >
                <Facebook className="w-3.5 h-3.5" />
                Facebook
              </a>
            )}
            {settings.youtubeUrl && (
              <a
                href={settings.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-white hover:text-[#F5BD12] transition-colors whitespace-nowrap"
              >
                <Youtube className="w-3.5 h-3.5" />
                YouTube
              </a>
            )}
          </div>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">
            Detailing Services
          </h3>
          <ul className="space-y-2.5 text-sm">
            {services.slice(0, 8).map((svc) => (
              <li key={svc.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/services/${svc.slug}`)}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {svc.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">
            Studio Navigation
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Home
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/services')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                All Services
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/gallery')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Before & After Gallery
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                About CarsPaa Studio
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/book')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Book an Appointment
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Contact & Directions
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="text-[#F5BD12] hover:underline cursor-pointer"
              >
                Staff CRM Login
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">
            Studio Information
          </h3>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#119447] shrink-0 mt-0.5" />
              <span>{settings.address}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-[#119447] shrink-0 mt-0.5" />
              <span>{settings.phone}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#119447] shrink-0 mt-0.5" />
              <span>{settings.email}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#F5BD12] shrink-0 mt-0.5" />
              <span>{settings.openingHours}</span>
            </li>
          </ul>
        </div>
      </motion.div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A5A5A5]">
          <p>
            © {new Date().getFullYear()} {settings.businessName}. {settings.tagline}.
          </p>
          <p>All studio pricing, schedules, and packages are managed live via CarsPaa CRM.</p>
        </div>
      </div>
    </footer>
  );
};
