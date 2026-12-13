import React from 'react';
import { motion } from 'motion/react';
import { MessageCircle } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { buildWhatsAppUrl } from '../../lib/whatsapp';

export const WhatsAppFloat: React.FC = () => {
  const { settings } = useStudio();
  const targetNumber = settings.whatsappNumber || settings.phone;
  const href = buildWhatsAppUrl(
    targetNumber,
    `Hello ${settings.businessName}, I would like to enquire about detailing services.`
  );

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      initial={{ opacity: 0, scale: 0.85, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      whileHover={{ scale: 1.05, y: -2 }}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.35, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#119447] text-white font-semibold text-sm shadow-lg hover:bg-[#0e7d3b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5BD12]"
    >
      <MessageCircle className="w-5 h-5" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp Studio</span>
    </motion.a>
  );
};
