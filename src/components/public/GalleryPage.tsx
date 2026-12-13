import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Maximize2, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { GalleryCategory, GalleryItem } from '../../types/crm';
import { BeforeAfterSlider } from './BeforeAfterSlider';

const CATEGORIES: ('All' | GalleryCategory)[] = [
  'All',
  'Before & After',
  'Ceramic Coating',
  'PPF Installations',
  'Paint Correction',
  'Interior Detailing',
  'Customer Vehicles',
];

export const GalleryPage: React.FC = () => {
  const { gallery, navigate } = useStudio();
  const [activeCategory, setActiveCategory] = useState<'All' | GalleryCategory>('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const filtered =
    activeCategory === 'All'
      ? gallery
      : activeCategory === 'Before & After'
        ? gallery.filter((g) => g.isBeforeAfter || g.category === 'Before & After')
        : gallery.filter((g) => g.category === activeCategory);

  const comparisons = gallery.filter((g) => g.isBeforeAfter && g.beforeImageUrl);

  return (
    <div className="bg-[#080808] text-white min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-14">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
              Studio Portfolio
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
              Results inside the light booth
            </h1>
            <p className="text-base text-[#A5A5A5]">
              Inspect our ceramic coatings, PPF wraps, paint correction transformations, and
              interior restorations.
            </p>
          </div>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('/book')}
            className="btn-gold-glow px-5 py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] shrink-0 cursor-pointer"
          >
            Book Your Vehicle
          </motion.button>
        </motion.div>

        {/* Animated Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#151515] border border-white/10 rounded-xl w-fit">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#080808] font-semibold' : 'text-[#A5A5A5] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="gallery-category-pill"
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-lg bg-[#F5BD12]"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Before & After Sliders */}
        <AnimatePresence initial={false}>
          {(activeCategory === 'All' || activeCategory === 'Before & After') &&
            comparisons.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                <h2 className="font-display text-2xl font-bold text-white">
                  Before & After Comparisons
                </h2>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {comparisons.map((item) => (
                    <BeforeAfterSlider
                      key={item.id}
                      beforeSrc={item.beforeImageUrl!}
                      afterSrc={item.imageUrl}
                      title={item.title}
                      vehicle={item.vehicleName}
                      description={item.description}
                    />
                  ))}
                </div>
              </motion.div>
            )}
        </AnimatePresence>

        {/* Filtered Gallery Grid */}
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {filtered.map((item, idx) => (
              <motion.div
                layout
                key={item.id}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -8 }}
                whileHover={{ y: -5 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.035, 0.14),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group relative luxury-card-shadow bg-[#151515] border border-white/10 hover:border-[#F5BD12]/45 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] z-10 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ${
                    idx % 2 === 0 ? 'bg-[#F5BD12]' : 'bg-[#119447]'
                  }`}
                />
                <div className="relative aspect-[4/3] bg-[#080808] overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    onClick={() => setLightboxItem(item)}
                    className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-700 ease-out cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label={`Inspect ${item.title}`}
                    onClick={() => setLightboxItem(item)}
                    className="absolute bottom-3 right-3 p-2 rounded-lg bg-[#080808]/85 border border-white/15 text-white hover:bg-[#F5BD12] hover:text-[#080808] hover:scale-105 transition-all cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 space-y-1.5">
                  <div className="text-xs text-[#A5A5A5]">
                    <span className="text-[#119447] font-medium">{item.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{item.vehicleName}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white group-hover:text-[#F5BD12] transition-colors">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-[#A5A5A5] leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {filtered.length === 0 && (
          <div className="p-12 rounded-xl bg-[#151515] border border-white/10 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-white">
              No gallery items in this category yet
            </p>
            <p className="text-sm text-[#A5A5A5]">
              Studio staff can upload new vehicles from the CRM Gallery Manager.
            </p>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setLightboxItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-4xl w-full bg-[#151515] border border-white/15 rounded-xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
                <div>
                  <p className="text-xs text-[#F5BD12]">{lightboxItem.vehicleName}</p>
                  <h3 className="font-display font-semibold text-white">
                    {lightboxItem.title}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close lightbox"
                  onClick={() => setLightboxItem(null)}
                  className="p-2 rounded-lg text-[#A5A5A5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[75vh] object-contain bg-[#080808]"
              />
              {lightboxItem.description && (
                <div className="px-5 py-3 border-t border-white/10 text-xs text-[#A5A5A5]">
                  {lightboxItem.description}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
