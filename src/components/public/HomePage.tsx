import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  ExternalLink,
  Facebook,
  Instagram,
  MapPin,
  Navigation,
  ShieldCheck,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { STUDIO_IMAGES } from '../../data/defaults';
import { formatPackagePrice } from '../../lib/whatsapp';
import { StudioMap } from '../common/StudioMap';
import { BeforeAfterSlider } from './BeforeAfterSlider';

export const HomePage: React.FC = () => {
  const { settings, services, gallery, navigate, setPreselectedServiceId } = useStudio();
  const heroRef = useRef<HTMLElement>(null);
  const facilityRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroImageY = useTransform(heroProgress, [0, 1], ['0%', '14%']);
  const heroContentY = useTransform(heroProgress, [0, 1], ['0px', '32px']);
  const heroOpacity = useTransform(heroProgress, [0, 0.9], [1, 0.35]);

  const { scrollYProgress: facilityProgress } = useScroll({
    target: facilityRef,
    offset: ['start end', 'end start'],
  });
  const facilityImageY = useTransform(facilityProgress, [0, 1], ['-6%', '6%']);

  const activeServices = services.filter((s) => s.active);
  const beforeAfterItems = gallery.filter((g) => g.isBeforeAfter);
  const primaryComparison = beforeAfterItems[0] || {
    title: 'Multi-Stage Correction & Ceramic Finish',
    vehicleName: 'Porsche 911 GT3',
    description:
      'Calibrated defect removal followed by dual-layer hydrophobic ceramic protection.',
    imageUrl: STUDIO_IMAGES.hero,
    beforeImageUrl: STUDIO_IMAGES.correction,
  };

  const featuredPackages = activeServices
    .flatMap((svc) =>
      svc.packages.slice(0, 1).map((pkg) => ({
        serviceId: svc.id,
        serviceSlug: svc.slug,
        serviceName: svc.name,
        category: svc.category,
        pkg,
      }))
    )
    .slice(0, 4);

  const headlineWords = settings.heroHeadline.split(' ').filter(Boolean);

  const handleBookService = (serviceId: string) => {
    setPreselectedServiceId(serviceId);
    navigate('/book');
  };

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${settings.lat},${settings.lng}`;

  return (
    <div className="bg-[#080808] text-white">
      {/* Full-Screen Cinematic Hero (slides beneath transparent navbar) */}
      <section
        ref={heroRef}
        className="relative -mt-20 min-h-[92vh] flex items-end pb-16 sm:pb-24 pt-32 overflow-hidden"
      >
        <motion.div
          style={{ y: heroImageY }}
          className="absolute inset-0 w-full h-[112%] -top-[6%] pointer-events-none"
        >
          <motion.img
            src={STUDIO_IMAGES.hero}
            alt="Luxury Porsche 911 GT3 inside CarsPaa Studio detailing bay"
            referrerPolicy="no-referrer"
            initial={{ scale: 1.12, opacity: 0.72 }}
            animate={{ scale: 1.02, opacity: 1 }}
            transition={{ duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
            className="w-full h-full object-cover object-center will-change-transform"
          />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/60 to-[#080808]/55" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent animate-sheen"
        />

        <motion.div
          style={{ y: heroContentY, opacity: heroOpacity }}
          className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 w-full"
        >
          <div className="max-w-3xl space-y-5">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="text-xs sm:text-sm font-medium tracking-[0.18em] text-[#F5BD12]"
            >
              {settings.businessName} · {settings.tagline}
            </motion.p>

            {/* Animated Gold Accent Line */}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.72, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="h-[2px] w-20 bg-gradient-to-r from-[#F5BD12] to-[#F5BD12]/30 origin-left"
            />

            {/* Staggered Word Headline Reveal */}
            <h1
              className="font-display font-bold text-white leading-[1.06] tracking-tight flex flex-wrap gap-x-[0.26em] gap-y-1"
              style={{
                fontSize: 'clamp(2.35rem, 5vw, 4.25rem)',
                textWrap: 'balance',
              }}
            >
              {headlineWords.map((word, idx) => (
                <span key={`${word}-${idx}`} className="inline-block overflow-hidden pb-1">
                  <motion.span
                    initial={{ y: '105%', opacity: 0 }}
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{
                      duration: 0.56,
                      delay: 0.18 + Math.min(idx * 0.045, 0.36),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="inline-block will-change-transform"
                  >
                    {word}
                  </motion.span>
                </span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="text-base sm:text-xl text-[#D4D4D4] max-w-2xl leading-relaxed"
            >
              {settings.heroSubheading}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-4 pt-2"
            >
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate('/book')}
                className="group btn-gold-glow inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm sm:text-base hover:bg-[#e5ae0b] cursor-pointer"
              >
                Book an Appointment
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate('/services')}
                className="group inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-white/10 backdrop-blur-sm border border-white/20 text-white font-medium text-sm sm:text-base hover:bg-white/15 hover:border-[#F5BD12]/40 transition-all duration-200 cursor-pointer"
              >
                Explore Services
                <ArrowRight className="w-4 h-4 opacity-70 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1" />
              </motion.button>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* Animated Service Highlights Marquee */}
      <section
        aria-label="Service highlights"
        className="border-t border-white/10 bg-[#0d0d0d] overflow-hidden py-3.5"
      >
        <div className="animate-marquee items-center">
          {[...activeServices, ...activeServices].map((svc, i) => (
            <button
              key={`${svc.id}-${i}`}
              type="button"
              onClick={() => navigate(`/services/${svc.slug}`)}
              className="inline-flex items-center gap-4 px-5 text-xs sm:text-sm font-medium text-[#D4D4D4] hover:text-[#F5BD12] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="text-[#F5BD12] font-mono text-[11px]">
                0{(i % activeServices.length) + 1}
              </span>
              <span>{svc.name}</span>
              <span className="text-[#A5A5A5] text-xs">{svc.duration}</span>
              <span aria-hidden="true" className="text-white/20">
                /
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Studio Craft Highlights Strip */}
      <section className="border-y border-white/10 bg-[#151515]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              kicker: '01. Optical Inspection',
              color: 'text-[#F5BD12]',
              title: 'Multi-Spectrum Defect Mapping',
              desc: 'Ultrasonic clear-coat readings prior to every correction stage.',
            },
            {
              kicker: '02. Controlled Bays',
              color: 'text-[#119447]',
              title: 'Dust-Isolated Curing Studio',
              desc: 'Climate-managed application bays for PPF and SiO2 bonding.',
            },
            {
              kicker: '03. Surface Chemistry',
              color: 'text-[#F5BD12]',
              title: 'pH-Neutral Safe Care',
              desc: 'Zero harsh acids, zero filler glazes, pure clear-coat preservation.',
            },
            {
              kicker: '04. Digital Service Log',
              color: 'text-[#119447]',
              title: 'Verified CRM Warranty Track',
              desc: 'Every booking, treatment, and maintenance visit recorded cleanly.',
            },
          ].map((item, idx) => (
            <motion.div
              key={item.kicker}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.36, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-1"
            >
              <p className={`text-xs ${item.color} font-medium`}>{item.kicker}</p>
              <p className="font-display text-base font-semibold text-white">{item.title}</p>
              <p className="text-xs text-[#A5A5A5]">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Services Bento Showcase */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 space-y-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
              Crafted Automotive Treatments
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-white"
              style={{ textWrap: 'balance' }}
            >
              Eight specialized disciplines under one roof
            </h2>
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="h-[1px] w-24 bg-[#F5BD12]/60 origin-left"
            />
          </div>
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="group inline-flex items-center gap-2 text-sm font-medium text-[#F5BD12] hover:underline shrink-0 cursor-pointer"
          >
            View all service details
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {activeServices.map((svc, idx) => (
            <motion.div
              key={svc.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              whileHover={{ y: -5 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.36,
                delay: Math.min(idx * 0.045, 0.22),
                ease: [0.16, 1, 0.3, 1],
              }}
              className={`group relative luxury-card-shadow bg-[#151515] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#F5BD12]/50 ${
                idx < 2 ? 'lg:col-span-2' : ''
              }`}
            >
              {/* Animated Top Gold/Green Accent Sweep */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] z-10 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ${
                  idx % 2 === 0 ? 'bg-[#F5BD12]' : 'bg-[#119447]'
                }`}
              />

              <div className="relative aspect-[16/10] overflow-hidden bg-[#080808]">
                <img
                  src={svc.imageKey}
                  alt={svc.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#151515] via-transparent to-transparent" />
              </div>

              <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#A5A5A5]">
                    <span>0{idx + 1}.</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#119447] font-medium">{svc.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{svc.duration}</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-white group-hover:text-[#F5BD12] transition-colors duration-200">
                    {svc.name}
                  </h3>
                  <p className="text-sm text-[#A5A5A5] line-clamp-2">{svc.tagline}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => navigate(`/services/${svc.slug}`)}
                    className="group/link text-sm font-medium text-white hover:text-[#F5BD12] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Service Guide
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/link:translate-x-1" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBookService(svc.id)}
                    className="btn-gold-glow text-xs font-semibold text-[#080808] bg-[#F5BD12] px-3 py-1.5 rounded-md hover:bg-[#e5ae0b] cursor-pointer"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Before & After Showcase */}
      <section className="bg-[#151515] border-y border-white/10 py-20 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 space-y-5"
          >
            <p className="text-xs font-medium tracking-wider text-[#119447]">
              Before & After Precision
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-white"
              style={{ textWrap: 'balance' }}
            >
              True correction, never temporary glaze
            </h2>
            <p className="text-sm sm:text-base text-[#A5A5A5] leading-relaxed">
              Drag the inspection divider to compare untreated surface haze against our
              corrected, ceramic-sealed finish. Every swirl mark and oxidation layer is
              mechanically leveled before protection is applied.
            </p>
            <ul className="space-y-2.5 text-sm text-[#D4D4D4]">
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#119447] shrink-0" />
                <span>Panel-by-panel paint depth measurement log</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#119447] shrink-0" />
                <span>IPA solvent wipe verification under CRI 95+ lights</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#119447] shrink-0" />
                <span>Seamless PPF edge wrapping & infrared ceramic curing</span>
              </li>
            </ul>
            <div className="pt-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate('/gallery')}
                className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/20 text-sm font-medium text-white hover:bg-white/10 hover:border-[#F5BD12]/50 transition-all cursor-pointer"
              >
                Explore Full Gallery
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <BeforeAfterSlider
              beforeSrc={primaryComparison.beforeImageUrl || STUDIO_IMAGES.correction}
              afterSrc={primaryComparison.imageUrl}
              title={primaryComparison.title}
              vehicle={primaryComparison.vehicleName}
              description={primaryComparison.description}
            />
          </motion.div>
        </div>
      </section>

      {/* Why Choose CarsPaa Studio & Featured Packages */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <motion.div
            ref={facilityRef}
            initial={{ clipPath: 'inset(7% 0% 7% 0%)', opacity: 0.7 }}
            whileInView={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative rounded-xl overflow-hidden border border-white/10 min-h-[340px]"
          >
            <motion.img
              style={{ y: facilityImageY }}
              src={STUDIO_IMAGES.facility}
              alt="CarsPaa Studio climate-controlled detailing bays"
              referrerPolicy="no-referrer"
              className="w-full h-[112%] -mt-[6%] object-cover will-change-transform"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/90 via-transparent to-transparent flex items-end p-6">
              <div>
                <p className="text-xs text-[#F5BD12] font-medium">Studio Architecture</p>
                <p className="font-display text-xl font-semibold text-white mt-0.5">
                  Purpose-built bays engineered for contamination-free finishing
                </p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.42, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
                Why Choose {settings.businessName}
              </p>
              <h2 className="font-display text-3xl font-bold text-white">
                Purity in every polish, verified at every stage
              </h2>
              <p className="text-sm sm:text-base text-[#A5A5A5] leading-relaxed">
                {settings.philosophy}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.2 }}
                className="luxury-card-shadow p-5 rounded-xl bg-[#151515] border border-white/10 hover:border-[#119447]/50 space-y-2"
              >
                <ShieldCheck className="w-5 h-5 text-[#119447]" />
                <h3 className="font-display font-semibold text-white text-base">
                  Documented Care
                </h3>
                <p className="text-xs text-[#A5A5A5] leading-relaxed">
                  Every vehicle inspection, polish stage, and product batch is logged in your
                  CRM profile.
                </p>
              </motion.div>
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.2 }}
                className="luxury-card-shadow p-5 rounded-xl bg-[#151515] border border-white/10 hover:border-[#F5BD12]/50 space-y-2"
              >
                <Award className="w-5 h-5 text-[#F5BD12]" />
                <h3 className="font-display font-semibold text-white text-base">
                  Dedicated Technicians
                </h3>
                <p className="text-xs text-[#A5A5A5] leading-relaxed">
                  Trained specialists assigned per vehicle discipline—paint correction, PPF, or
                  cabin care.
                </p>
              </motion.div>
            </div>
          </motion.div>
        </div>

        {/* Featured Packages (Configurable from Admin CRM) */}
        <div className="space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium tracking-wider text-[#119447]">
                Studio Packages
              </p>
              <h2 className="font-display text-3xl font-bold text-white mt-1">
                Featured treatment packages
              </h2>
            </div>
            <p className="text-xs text-[#A5A5A5]">
              Package rates and inclusions are updated live by studio management.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredPackages.map(({ serviceId, serviceSlug, serviceName, category, pkg }, idx) => (
              <motion.div
                key={pkg.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.34, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="group relative luxury-card-shadow bg-[#151515] border border-white/10 hover:border-[#F5BD12]/45 rounded-xl p-6 flex flex-col justify-between space-y-5 overflow-hidden"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-[#F5BD12] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300"
                />
                <div className="space-y-3">
                  <div className="text-xs text-[#A5A5A5]">
                    {category} · {pkg.duration}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {pkg.name}
                  </h3>
                  <p className="text-xs text-[#F5BD12] font-medium">{serviceName}</p>
                  <p className="text-sm text-[#A5A5A5] leading-relaxed">{pkg.description}</p>
                  <ul className="space-y-1.5 pt-2">
                    {pkg.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2 text-xs text-[#D4D4D4]">
                        <Check className="w-3.5 h-3.5 text-[#119447] shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#A5A5A5]">Studio Rate</span>
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      {formatPackagePrice(pkg.price, settings.currencySymbol)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleBookService(serviceId)}
                      className="btn-gold-glow flex-1 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
                    >
                      Book Package
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/services/${serviceSlug}`)}
                      className="px-3 py-2 rounded-lg border border-white/15 text-xs text-white hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      Details
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Instagram, Facebook & YouTube + Verified Client Experience Section */}
      <section className="bg-[#151515] border-y border-white/10 py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Official Social Channels: Instagram, Facebook & YouTube */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 bg-[#080808] border border-white/10 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#119447] bg-white shrink-0">
                  <img
                    src={STUDIO_IMAGES.logoProfile}
                    alt="CarsPaa Studio Official Profile"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_44.5%] scale-[1.58]"
                  />
                </div>
                <div>
                  <p className="font-display font-semibold text-white text-base">
                    {settings.businessName}
                  </p>
                  <p className="text-xs text-[#F5BD12]">
                    {settings.instagramHandle || '@carspaaofficial'} · Official Channels
                  </p>
                  <p className="text-xs text-[#A5A5A5] mt-0.5">{settings.tagline}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[STUDIO_IMAGES.ceramic, STUDIO_IMAGES.ppf, STUDIO_IMAGES.interior].map(
                (src, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => navigate('/gallery')}
                    className="aspect-square rounded-lg overflow-hidden border border-white/10 cursor-pointer group"
                  >
                    <img
                      src={src}
                      alt={`Studio showcase ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                )
              )}
            </div>

            <div className="divide-y divide-white/10 border-t border-white/10 pt-1">
              <a
                href={settings.instagramUrl || 'https://www.instagram.com/carspaaofficial/'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 py-3.5 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Instagram className="w-5 h-5 text-[#F5BD12] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white group-hover:text-[#F5BD12] transition-colors truncate">
                      Instagram · {settings.instagramHandle || '@carspaaofficial'}
                    </p>
                    <p className="text-xs text-[#A5A5A5] truncate">
                      Daily ceramic curing & bay transformations
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white group-hover:text-[#F5BD12] whitespace-nowrap shrink-0">
                  Follow
                  <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </a>

              <a
                href={settings.facebookUrl || 'https://www.facebook.com/carspaaofficial/'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 py-3.5 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Facebook className="w-5 h-5 text-[#119447] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white group-hover:text-[#F5BD12] transition-colors truncate">
                      {settings.facebookPageName || 'Carspaa The Premium Detailing Studio'}
                    </p>
                    <p className="text-xs text-[#A5A5A5] truncate">
                      Facebook Page · Photos, Reels & Mohali updates
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white group-hover:text-[#F5BD12] whitespace-nowrap shrink-0">
                  Visit Page
                  <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </a>

              <a
                href={settings.youtubeUrl || 'https://www.youtube.com/@carspaaofficial'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 pt-3.5 pb-1 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Youtube className="w-5 h-5 text-[#F5BD12] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white group-hover:text-[#F5BD12] transition-colors truncate">
                      YouTube · Carspaa ({settings.youtubeHandle || '@carspaaofficial'})
                    </p>
                    <p className="text-xs text-[#A5A5A5] truncate">
                      High-end detailing films, paint correction & Shorts
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white group-hover:text-[#F5BD12] whitespace-nowrap shrink-0">
                  Subscribe
                  <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </a>
            </div>
          </motion.div>

          {/* Client Feedback & Studio Transparency Block (Zero Fabricated Testimonials) */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.36, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="space-y-2">
              <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
                Client Experience & Quality Standard
              </p>
              <h2 className="font-display text-3xl font-bold text-white">
                Verified client reviews & transparent bay inspections
              </h2>
              <p className="text-sm sm:text-base text-[#A5A5A5] leading-relaxed">
                We publish only authentic, verified client feedback and documented before-and-after
                paint reports—never fabricated ratings. Book a consultation or inspect our active
                bays in person.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-[#080808] border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-xs text-[#119447] font-medium">
                  <Sparkles className="w-4 h-4" />
                  <span>Handover Inspection</span>
                </div>
                <p className="font-display font-semibold text-white text-base">
                  Final Light-Booth Walkthrough
                </p>
                <p className="text-xs text-[#A5A5A5] leading-relaxed">
                  Every client inspects their vehicle alongside our lead technician under calibrated
                  daylight LEDs before signing off delivery.
                </p>
              </div>
              <div className="p-5 rounded-xl bg-[#080808] border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-xs text-[#F5BD12] font-medium">
                  <Clock className="w-4 h-4" />
                  <span>Dedicated Support</span>
                </div>
                <p className="font-display font-semibold text-white text-base">
                  Aftercare & Maintenance Reminders
                </p>
                <p className="text-xs text-[#A5A5A5] leading-relaxed">
                  Our CRM schedules your complimentary coating inspection and wash reminders
                  automatically.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Studio Location & Google Maps Section */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-5 sm:px-8 py-20 space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium tracking-wider text-[#119447]">
              Visit The Studio
            </p>
            <h2 className="font-display text-3xl font-bold text-white">
              Location & Directions
            </h2>
          </div>
          <motion.a
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#119447] text-white text-sm font-semibold hover:bg-[#0e7d3b] transition-colors shrink-0"
          >
            <Navigation className="w-4 h-4" />
            Get Directions
            <ExternalLink className="w-3.5 h-3.5" />
          </motion.a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8">
            <StudioMap
              center={{ lat: settings.lat, lng: settings.lng }}
              markers={[
                {
                  id: 'studio-hq',
                  title: settings.businessName,
                  subtitle: settings.tagline,
                  address: settings.address,
                  lat: settings.lat,
                  lng: settings.lng,
                  isPrimary: true,
                },
              ]}
              heightClass="h-[380px] sm:h-[420px]"
            />
          </div>

          <div className="lg:col-span-4 bg-[#151515] border border-white/10 rounded-xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div>
                <p className="text-xs text-[#F5BD12] font-medium">Studio Address</p>
                <p className="text-sm text-white mt-1 flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#119447] shrink-0 mt-0.5" />
                  <span>{settings.address}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-[#F5BD12] font-medium">Opening Hours</p>
                <p className="text-sm text-[#D4D4D4] mt-1">{settings.openingHours}</p>
              </div>
              <div>
                <p className="text-xs text-[#F5BD12] font-medium">Direct Desk</p>
                <p className="text-sm text-[#D4D4D4] mt-1">{settings.phone}</p>
                <p className="text-sm text-[#A5A5A5] mt-0.5">{settings.email}</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => navigate('/book')}
                className="btn-gold-glow w-full py-3 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] cursor-pointer"
              >
                Schedule Bay Visit
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="w-full py-2.5 rounded-lg border border-white/15 text-white text-sm font-medium hover:bg-white/5 transition-colors cursor-pointer"
              >
                Send Enquiry
              </button>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
};
