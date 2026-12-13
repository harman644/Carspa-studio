import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Shield, Sparkles, Users } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { STUDIO_IMAGES } from '../../data/defaults';
import { CarsPaaLogo } from '../common/CarsPaaLogo';

export const AboutPage: React.FC = () => {
  const { settings, navigate } = useStudio();

  const teamDisciplines = [
    {
      role: 'Lead Paint Correction Specialists',
      focus: 'Ultrasonic depth mapping, multi-stage rotary/DA defect leveling & jeweling.',
    },
    {
      role: 'Certified PPF & Film Technicians',
      focus: 'Computer-plotted & custom bulk-wrapped polyurethane installations.',
    },
    {
      role: 'Ceramic & Surface Chemists',
      focus: 'Climate-controlled SiO2/graphene matrix bonding & infrared curing.',
    },
    {
      role: 'Cabin Restoration Artisans',
      focus: 'Dry-steam sanitization, Nappa leather conditioning & Alcantara care.',
    },
  ];

  return (
    <div className="bg-[#080808] text-white min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-20">
        {/* Header Story */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <CarsPaaLogo size="lg" showWordmark showTagline />
            <h1
              className="font-display text-4xl sm:text-5xl font-bold text-white"
              style={{ textWrap: 'balance' }}
            >
              Craftsmanship built around Purity In Every Polish
            </h1>
            <p className="text-base text-[#D4D4D4] leading-relaxed">
              {settings.aboutStory}
            </p>
            <p className="text-sm sm:text-base text-[#A5A5A5] leading-relaxed">
              {settings.philosophy}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate('/book')}
                className="group btn-gold-glow inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] cursor-pointer"
              >
                Schedule a Studio Tour & Booking
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ clipPath: 'inset(6% 0% 6% 0%)', opacity: 0.7 }}
            animate={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="luxury-card-shadow rounded-xl overflow-hidden border border-white/10 bg-[#151515]">
              <img
                src={STUDIO_IMAGES.facility}
                alt="CarsPaa Studio Flagship Facility"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover hover:scale-[1.03] transition-transform duration-700"
              />
              <div className="p-6 border-t border-white/10">
                <p className="text-xs text-[#119447] font-medium">Studio Facilities</p>
                <p className="font-display text-lg font-semibold text-white mt-1">
                  Climate-Managed Bays, Deionized Water & Inspection Lighting
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Team & Craftsmanship Pillars */}
        <div className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
              The Studio Team
            </p>
            <h2 className="font-display text-3xl font-bold text-white">
              Dedicated specialists across every bay
            </h2>
            <p className="text-sm text-[#A5A5A5]">
              Live technician rosters, shifts, and job completions are coordinated internally
              through our staff CRM.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {teamDisciplines.map((item, idx) => (
              <motion.div
                key={item.role}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="luxury-card-shadow bg-[#151515] border border-white/10 hover:border-[#F5BD12]/40 rounded-xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-[#A5A5A5]">
                  <span>0{idx + 1}.</span>
                  <Users className="w-4 h-4 text-[#119447]" />
                </div>
                <h3 className="font-display text-lg font-semibold text-white">
                  {item.role}
                </h3>
                <p className="text-sm text-[#A5A5A5] leading-relaxed">{item.focus}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Quality & Customer Satisfaction Pledge */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[#151515] border border-white/10 rounded-xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8"
        >
          <div className="space-y-3">
            <Shield className="w-6 h-6 text-[#119447]" />
            <h3 className="font-display text-xl font-semibold text-white">
              Surface Safety First
            </h3>
            <p className="text-sm text-[#A5A5A5] leading-relaxed">
              Every clear coat is measured before polishing. We preserve OEM paint longevity rather
              than chasing aggressive shortcuts.
            </p>
          </div>
          <div className="space-y-3">
            <Sparkles className="w-6 h-6 text-[#F5BD12]" />
            <h3 className="font-display text-xl font-semibold text-white">
              Honest Expectations
            </h3>
            <p className="text-sm text-[#A5A5A5] leading-relaxed">
              Before work begins, we walk you through every panel under inspection lighting and
              confirm the exact scope in writing.
            </p>
          </div>
          <div className="space-y-3">
            <Check className="w-6 h-6 text-[#119447]" />
            <h3 className="font-display text-xl font-semibold text-white">
              Ongoing Maintenance
            </h3>
            <p className="text-sm text-[#A5A5A5] leading-relaxed">
              Every service links to your digital vehicle profile so aftercare washes and coating
              inspections stay effortless.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
