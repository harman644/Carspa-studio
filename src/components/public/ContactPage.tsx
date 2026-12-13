import React, { useState } from 'react';
import { motion } from 'motion/react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Youtube,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { buildMailtoUrl, buildWhatsAppUrl } from '../../lib/whatsapp';
import { StudioMap } from '../common/StudioMap';

export const ContactPage: React.FC = () => {
  const { settings, services, navigate } = useStudio();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleInfo, setVehicleInfo] = useState('');
  const [serviceInterest, setServiceInterest] = useState(services[0]?.name || 'Ceramic Coating');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${settings.lat},${settings.lng}`;
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber || settings.phone,
    `Hello ${settings.businessName}, I have an enquiry about detailing services.`
  );
  const mailtoUrl = buildMailtoUrl(
    settings.email,
    `${settings.businessName} Service Enquiry`,
    'Hello CarsPaa Studio team,\n\nI would like more information about:'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (name.trim().length < 2 || phone.trim().length < 5) {
      setErrorMsg('Please provide your name and a valid contact phone number.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'leads'), {
        name: name.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        email: email.trim().slice(0, 120),
        vehicleInfo: vehicleInfo.trim().slice(0, 140),
        serviceInterest: serviceInterest.slice(0, 120),
        source: 'Website',
        stage: 'New Lead',
        notes: notes.trim().slice(0, 1500),
        communicationLog: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setVehicleInfo('');
      setNotes('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'leads');
      } catch (wrapped) {
        setErrorMsg(
          wrapped instanceof Error
            ? 'Unable to submit enquiry right now. Please try WhatsApp or phone.'
            : 'Submission failed.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#080808] text-white min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-16">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
            Contact & Studio Visit
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white">
            Connect with {settings.businessName}
          </h1>
          <p className="text-base text-[#A5A5A5]">
            Send a detailing enquiry directly to our CRM desk, chat on WhatsApp, or schedule an
            appointment online.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Contact Form */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 bg-[#151515] border border-white/10 rounded-xl p-6 sm:p-8"
          >
            {submitted ? (
              <div className="py-10 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-[#119447] mx-auto" />
                <h2 className="font-display text-2xl font-bold text-white">
                  Enquiry received by our studio desk
                </h2>
                <p className="text-sm text-[#A5A5A5] max-w-md mx-auto">
                  Your request has been logged into our CRM pipeline. A detailing advisor will
                  reach out shortly.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-4 py-2.5 rounded-lg border border-white/15 text-sm text-white hover:bg-white/5 cursor-pointer"
                  >
                    Send Another Enquiry
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/book')}
                    className="px-5 py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] text-sm font-semibold hover:bg-[#e5ae0b] cursor-pointer"
                  >
                    Book an Appointment
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <h2 className="font-display text-xl font-semibold text-white">
                  Request Consultation or Quotation
                </h2>

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#A5A5A5]">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#A5A5A5]">
                      Phone / WhatsApp Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Contact number"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#A5A5A5]">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#A5A5A5]">
                      Vehicle Brand & Model
                    </label>
                    <input
                      type="text"
                      value={vehicleInfo}
                      onChange={(e) => setVehicleInfo(e.target.value)}
                      placeholder="e.g. Porsche Macan / BMW X5"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Service of Interest
                  </label>
                  <select
                    value={serviceInterest}
                    onChange={(e) => setServiceInterest(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Message / Condition Notes
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share paint condition, desired packages, or preferred callback time..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-gold-glow w-full py-3 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Submitting Enquiry...' : 'Submit Enquiry'}
                </button>
              </form>
            )}
          </motion.div>

          {/* Direct Channels & Hours */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 space-y-5"
          >
            <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-xl font-semibold text-white">
                Direct Channels
              </h2>
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#119447] mt-1 shrink-0" />
                  <div>
                    <p className="text-xs text-[#A5A5A5]">Studio Phone</p>
                    <p className="text-white font-medium mt-0.5">{settings.phone}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#119447] mt-1 shrink-0" />
                  <div>
                    <p className="text-xs text-[#A5A5A5]">Email</p>
                    <a
                      href={mailtoUrl}
                      className="text-white font-medium hover:text-[#F5BD12] mt-0.5 inline-block"
                    >
                      {settings.email}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#119447] mt-1 shrink-0" />
                  <div>
                    <p className="text-xs text-[#A5A5A5]">Address</p>
                    <p className="text-white mt-0.5">{settings.address}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#F5BD12] mt-1 shrink-0" />
                  <div>
                    <p className="text-xs text-[#A5A5A5]">Business Opening Hours</p>
                    <p className="text-white mt-0.5">{settings.openingHours}</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#119447] text-white text-xs font-semibold hover:bg-[#0e7d3b] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Chat
                </a>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-white/15 text-white text-xs font-semibold hover:bg-white/5 transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  Get Directions
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-2.5">
                <p className="text-xs text-[#A5A5A5]">Official Social Pages</p>
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                  {settings.instagramUrl && (
                    <a
                      href={settings.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-white hover:border-[#F5BD12]/60 hover:text-[#F5BD12] transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-white hover:border-[#119447]/70 hover:text-[#F5BD12] transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-white hover:border-[#F5BD12]/60 hover:text-[#F5BD12] transition-colors whitespace-nowrap"
                    >
                      <Youtube className="w-3.5 h-3.5" />
                      YouTube
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-3">
              <p className="font-display font-semibold text-white text-base">
                Ready to reserve a bay?
              </p>
              <p className="text-xs text-[#A5A5A5]">
                Pick your detailing service, vehicle type, date, and open time slot online.
              </p>
              <button
                type="button"
                onClick={() => navigate('/book')}
                className="btn-gold-glow w-full py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] cursor-pointer"
              >
                Open Appointment Booking
              </button>
            </div>
          </motion.div>
        </div>

        {/* Google Maps */}
        <StudioMap
          center={{ lat: settings.lat, lng: settings.lng }}
          markers={[
            {
              id: 'studio-contact',
              title: settings.businessName,
              subtitle: settings.openingHours,
              address: settings.address,
              lat: settings.lat,
              lng: settings.lng,
              isPrimary: true,
            },
          ]}
          heightClass="h-[400px]"
        />
      </div>
    </div>
  );
};
