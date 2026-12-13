import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  MessageCircle,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { buildWhatsAppUrl, formatPackagePrice } from '../../lib/whatsapp';

export const ServicesIndexPage: React.FC = () => {
  const { services, settings, navigate, setPreselectedServiceId } = useStudio();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const activeServices = services.filter((s) => s.active);
  const categories = ['All', ...Array.from(new Set(activeServices.map((s) => s.category)))];

  const filtered =
    selectedCategory === 'All'
      ? activeServices
      : activeServices.filter((s) => s.category === selectedCategory);

  return (
    <div className="bg-[#080808] text-white min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl space-y-4"
        >
          <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
            {settings.businessName} · Service Menu
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-bold text-white"
            style={{ textWrap: 'balance' }}
          >
            Specialized detailing & protection treatments
          </h1>
          <p className="text-base text-[#A5A5A5] leading-relaxed">
            Select any treatment to inspect full process specifications, estimated bay duration,
            configurable studio packages, and frequently asked questions.
          </p>
        </motion.div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#151515] border border-white/10 rounded-xl w-fit">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#080808] font-semibold' : 'text-[#A5A5A5] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="services-category-pill"
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-lg bg-[#F5BD12]"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <AnimatePresence mode="popLayout">
            {filtered.map((svc, idx) => (
              <motion.div
                layout
                key={svc.id}
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -8 }}
                whileHover={{ y: -5 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.035, 0.14),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group relative luxury-card-shadow bg-[#151515] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#F5BD12]/45"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] z-10 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ${
                    idx % 2 === 0 ? 'bg-[#F5BD12]' : 'bg-[#119447]'
                  }`}
                />
                <div className="relative aspect-[16/9] bg-[#080808] overflow-hidden">
                  <img
                    src={svc.imageKey}
                    alt={svc.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#151515] via-transparent to-transparent" />
                </div>

                <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-[#A5A5A5]">
                      <span>0{idx + 1}.</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#119447] font-medium">{svc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{svc.duration}</span>
                    </div>
                    <h2 className="font-display text-2xl font-bold text-white group-hover:text-[#F5BD12] transition-colors">
                      {svc.name}
                    </h2>
                    <p className="text-sm text-[#A5A5A5] leading-relaxed">{svc.description}</p>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/services/${svc.slug}`)}
                      className="group/link inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#F5BD12] transition-colors cursor-pointer"
                    >
                      Explore Specifications
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover/link:translate-x-1" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreselectedServiceId(svc.id);
                        navigate('/book');
                      }}
                      className="btn-gold-glow px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};

export const ServiceDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { services, settings, navigate, setPreselectedServiceId } = useStudio();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const service = services.find((s) => s.slug === slug) || services[0];
  const otherServices = services.filter((s) => s.id !== service.id && s.active).slice(0, 4);

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber || settings.phone,
    `Hello ${settings.businessName}, I would like pricing and availability for ${service.name}.`
  );

  return (
    <div className="bg-[#080808] text-white min-h-screen pb-20">
      {/* Service Hero */}
      <section className="relative min-h-[54vh] flex items-end pb-14 pt-20 overflow-hidden border-b border-white/10">
        <motion.img
          src={service.imageKey}
          alt={service.name}
          referrerPolicy="no-referrer"
          initial={{ scale: 1.08, opacity: 0.75 }}
          animate={{ scale: 1.01, opacity: 1 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/75 to-[#080808]/40" />

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 w-full space-y-5">
          <button
            type="button"
            onClick={() => navigate('/services')}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#A5A5A5] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Services
          </button>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-3"
          >
            <div className="flex items-center gap-2 text-xs text-[#F5BD12] font-medium">
              <span>{service.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#D4D4D4]">
                <Clock className="w-3.5 h-3.5 text-[#119447]" />
                Est. Duration: {service.duration}
              </span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
              {service.name}
            </h1>
            <p className="text-base sm:text-lg text-[#D4D4D4] leading-relaxed">
              {service.tagline}
            </p>
          </motion.div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                setPreselectedServiceId(service.id);
                navigate('/book');
              }}
              className="group btn-gold-glow inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] cursor-pointer"
            >
              Book Now
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </motion.button>
            <motion.a
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#119447] text-white font-semibold text-sm hover:bg-[#0e7d3b] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Enquiry
            </motion.a>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 space-y-16">
        {/* Description + Benefits & Features */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Process Overview
            </h2>
            <p className="text-sm sm:text-base text-[#A5A5A5] leading-relaxed">
              {service.description}
            </p>
            <div className="p-5 rounded-xl bg-[#151515] border border-white/10 space-y-1">
              <p className="text-xs text-[#F5BD12] font-medium">Estimated Studio Time</p>
              <p className="font-display text-lg font-semibold text-white">
                {service.duration}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-white">
                Key Benefits
              </h3>
              <ul className="space-y-3">
                {service.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-[#D4D4D4]">
                    <Check className="w-4 h-4 text-[#119447] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-white">
                Included Steps
              </h3>
              <ul className="space-y-3">
                {service.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-[#D4D4D4]">
                    <Check className="w-4 h-4 text-[#F5BD12] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Available Packages */}
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Available Packages
            </h2>
            <p className="text-sm text-[#A5A5A5] mt-1">
              Final pricing depends on vehicle size and paint inspection; editable live by studio
              management.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {service.packages.map((pkg, idx) => (
              <motion.div
                key={pkg.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="group relative luxury-card-shadow bg-[#151515] border border-white/10 hover:border-[#F5BD12]/45 rounded-xl p-6 flex flex-col justify-between space-y-6 overflow-hidden"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-[#F5BD12] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300"
                />
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#A5A5A5]">
                    <span>{pkg.duration}</span>
                    {pkg.warranty && <span>{pkg.warranty}</span>}
                  </div>
                  <h3 className="font-display text-xl font-semibold text-white">
                    {pkg.name}
                  </h3>
                  <p className="text-sm text-[#A5A5A5]">{pkg.description}</p>
                  <ul className="space-y-2 pt-2">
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
                    <span className="text-xs text-[#A5A5A5]">Package Rate</span>
                    <span className="font-mono text-base font-semibold text-[#F5BD12] tabular-nums">
                      {formatPackagePrice(pkg.price, settings.currencySymbol)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPreselectedServiceId(service.id);
                      navigate('/book');
                    }}
                    className="btn-gold-glow w-full py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] cursor-pointer"
                  >
                    Book This Package
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* FAQs */}
        {service.faqs.length > 0 && (
          <div className="max-w-3xl space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#151515]">
              {service.faqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div key={faq.question} className="p-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-medium text-sm sm:text-base text-white">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#A5A5A5] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#F5BD12]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="mt-3 text-sm text-[#A5A5A5] leading-relaxed">
                            {faq.answer}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Explore Other Services */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          <h3 className="font-display text-lg font-semibold text-white">
            Explore Other Studio Treatments
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {otherServices.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/services/${item.slug}`)}
                className="text-left p-4 rounded-xl bg-[#151515] border border-white/10 hover:border-[#F5BD12]/50 transition-colors cursor-pointer"
              >
                <p className="text-xs text-[#119447]">{item.category}</p>
                <p className="font-display font-semibold text-white mt-1">{item.name}</p>
                <p className="text-xs text-[#A5A5A5] mt-1">{item.duration}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
