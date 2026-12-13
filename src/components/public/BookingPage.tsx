import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Calendar,
  Car,
  Clock,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { buildWhatsAppUrl, formatPackagePrice } from '../../lib/whatsapp';

const VEHICLE_TYPES = [
  'Sedan',
  'SUV / Crossover',
  'Coupe / Sports',
  'Luxury / Exotic',
  'Hatchback / Compact',
  'Pickup / Utility',
];

const TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM',
];

export const BookingPage: React.FC = () => {
  const { services, settings, preselectedServiceId, setPreselectedServiceId, navigate } =
    useStudio();

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);

  const [serviceId, setServiceId] = useState<string>(
    () => preselectedServiceId || activeServices[0]?.id || 'ceramic-coating'
  );
  const selectedService = useMemo(
    () => activeServices.find((s) => s.id === serviceId) || activeServices[0],
    [activeServices, serviceId]
  );

  const [packageName, setPackageName] = useState<string>('');
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[0]);
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);
  const [appointmentDate, setAppointmentDate] = useState(todayIso);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [timeSlot, setTimeSlot] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [requirements, setRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingCode: string;
    serviceName: string;
    packageName: string;
    date: string;
    timeSlot: string;
    vehicle: string;
    customerName: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedServiceId) {
      setServiceId(preselectedServiceId);
      setPreselectedServiceId(null);
    }
  }, [preselectedServiceId, setPreselectedServiceId]);

  useEffect(() => {
    if (selectedService?.packages?.length) {
      setPackageName(selectedService.packages[0].name);
    } else {
      setPackageName('');
    }
  }, [selectedService]);

  useEffect(() => {
    let cancelled = false;
    async function fetchTakenSlots() {
      setLoadingSlots(true);
      try {
        const snap = await getDocs(
          query(
            collection(db, 'availability'),
            where('date', '==', appointmentDate),
            limit(25)
          )
        );
        if (!cancelled) {
          const taken = snap.docs.map((d) => (d.data() as { timeSlot: string }).timeSlot);
          setBookedSlots(taken);
          if (taken.includes(timeSlot)) {
            setTimeSlot('');
          }
        }
      } catch (err) {
        console.warn('Availability check error:', err);
      } finally {
        if (!cancelled) {
          setLoadingSlots(false);
        }
      }
    }
    void fetchTakenSlots();
    return () => {
      cancelled = true;
    };
  }, [appointmentDate, timeSlot]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedService) {
      setErrorMsg('Please select a detailing service.');
      return;
    }
    if (!timeSlot) {
      setErrorMsg('Please choose an available appointment time slot.');
      return;
    }
    if (bookedSlots.includes(timeSlot)) {
      setErrorMsg('That time slot was just reserved. Please select another open slot.');
      return;
    }
    if (
      customerName.trim().length < 2 ||
      customerPhone.trim().length < 5 ||
      !vehicleBrand.trim() ||
      !vehicleModel.trim()
    ) {
      setErrorMsg('Please complete all required customer and vehicle fields.');
      return;
    }

    setSubmitting(true);
    try {
      const slotKey = `${appointmentDate}_${timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
      // Re-verify live availability to prevent double bookings
      const checkSnap = await getDocs(
        query(
          collection(db, 'availability'),
          where('date', '==', appointmentDate),
          where('timeSlot', '==', timeSlot),
          limit(1)
        )
      );
      if (!checkSnap.empty) {
        setBookedSlots((prev) => [...prev, timeSlot]);
        setTimeSlot('');
        setErrorMsg('That time slot is already booked. Please choose another available slot.');
        setSubmitting(false);
        return;
      }

      const apptRef = doc(collection(db, 'appointments'));
      const bookingCode = `CS-${Date.now().toString().slice(-6)}`;
      const chosenPkg = selectedService.packages.find((p) => p.name === packageName);

      const batch = writeBatch(db);
      batch.set(apptRef, {
        bookingCode,
        customerName: customerName.trim().slice(0, 120),
        customerPhone: customerPhone.trim().slice(0, 40),
        customerEmail: customerEmail.trim().slice(0, 120),
        customerAddress: customerAddress.trim().slice(0, 240),
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        packageName: packageName || selectedService.name,
        vehicleType,
        vehicleBrand: vehicleBrand.trim().slice(0, 60),
        vehicleModel: vehicleModel.trim().slice(0, 80),
        vehicleReg: vehicleReg.trim().toUpperCase().slice(0, 30),
        appointmentDate,
        timeSlot,
        durationMinutes: 120,
        status: 'New',
        requirements: requirements.trim().slice(0, 1000),
        estimatedAmount: chosenPkg?.price || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'availability', slotKey), {
        date: appointmentDate,
        timeSlot,
        appointmentId: apptRef.id,
        status: 'Booked',
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      setConfirmedBooking({
        bookingCode,
        serviceName: selectedService.name,
        packageName: packageName || selectedService.name,
        date: appointmentDate,
        timeSlot,
        vehicle: `${vehicleBrand.trim()} ${vehicleModel.trim()}`,
        customerName: customerName.trim(),
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'appointments');
      } catch {
        setErrorMsg(
          'Unable to complete booking right now. Please try another slot or contact us on WhatsApp.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const step1Done = Boolean(selectedService);
  const step2Done = Boolean(vehicleBrand.trim() && vehicleModel.trim());
  const step3Done = Boolean(appointmentDate && timeSlot);
  const step4Done = Boolean(customerName.trim().length >= 2 && customerPhone.trim().length >= 5);
  const completedSteps = [step1Done, step2Done, step3Done, step4Done].filter(Boolean).length;
  const progressRatio = completedSteps / 4;

  const progressSteps = [
    { num: '01', label: 'Service', done: step1Done },
    { num: '02', label: 'Vehicle', done: step2Done },
    { num: '03', label: 'Date & Slot', done: step3Done },
    { num: '04', label: 'Contact', done: step4Done },
  ];

  if (confirmedBooking) {
    const whatsappConfirmUrl = buildWhatsAppUrl(
      settings.whatsappNumber || settings.phone,
      `Hello ${settings.businessName}! I just submitted booking ${confirmedBooking.bookingCode} for ${confirmedBooking.serviceName} (${confirmedBooking.vehicle}) on ${confirmedBooking.date} at ${confirmedBooking.timeSlot}.`
    );

    return (
      <div className="bg-[#080808] text-white min-h-screen py-20 px-5">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl mx-auto bg-[#151515] border border-white/10 rounded-xl p-8 sm:p-10 space-y-6 text-center shadow-2xl"
        >
          <motion.div
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="w-16 h-16 rounded-full bg-[#119447]/15 border border-[#119447] flex items-center justify-center mx-auto text-[#119447]"
          >
            <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2.2">
              <motion.path
                d="M5 13l4 4L19 7"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.55, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          </motion.div>
          <div className="space-y-2">
            <p className="font-mono text-sm text-[#F5BD12] tabular-nums">
              Booking Code: {confirmedBooking.bookingCode}
            </p>
            <h1 className="font-display text-3xl font-bold text-white">
              Appointment Request Confirmed
            </h1>
            <p className="text-sm text-[#A5A5A5]">
              Your bay slot has been locked and routed to our detailing desk.
            </p>
          </div>

          <div className="bg-[#080808] border border-white/10 rounded-xl p-5 text-left grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#A5A5A5]">Client</p>
              <p className="text-white font-medium mt-0.5">{confirmedBooking.customerName}</p>
            </div>
            <div>
              <p className="text-xs text-[#A5A5A5]">Vehicle</p>
              <p className="text-white font-medium mt-0.5">{confirmedBooking.vehicle}</p>
            </div>
            <div>
              <p className="text-xs text-[#A5A5A5]">Service & Package</p>
              <p className="text-white font-medium mt-0.5">
                {confirmedBooking.serviceName} · {confirmedBooking.packageName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A5A5A5]">Date & Time Slot</p>
              <p className="text-[#F5BD12] font-mono tabular-nums mt-0.5">
                {confirmedBooking.date} · {confirmedBooking.timeSlot}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <motion.a
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              href={whatsappConfirmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#119447] text-white font-semibold text-sm hover:bg-[#0e7d3b] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Send Confirmation via WhatsApp
            </motion.a>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-3 rounded-lg border border-white/15 text-white text-sm font-medium hover:bg-white/5 transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="bg-[#080808] text-white min-h-screen py-16">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium tracking-wider text-[#F5BD12]">
              Online Bay Reservation
            </p>
            <h1 className="font-display text-4xl font-bold text-white">
              Book your detailing appointment
            </h1>
            <p className="text-sm sm:text-base text-[#A5A5A5]">
              Live slot validation prevents double bookings. Select your treatment, vehicle
              details, and preferred bay window.
            </p>
          </div>

          {/* Animated 4-Step Progress Indicator */}
          <div className="bg-[#151515] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {progressSteps.map((st) => (
                <div key={st.num} className="flex items-center gap-2.5 text-xs">
                  <span
                    className={`w-6 h-6 rounded-full font-mono text-[11px] font-semibold flex items-center justify-center border transition-colors duration-200 ${
                      st.done
                        ? 'bg-[#119447] border-[#119447] text-white'
                        : 'bg-[#080808] border-white/15 text-[#A5A5A5]'
                    }`}
                  >
                    {st.done ? '✓' : st.num}
                  </span>
                  <span className={st.done ? 'text-white font-medium' : 'text-[#A5A5A5]'}>
                    {st.label}
                  </span>
                </div>
              ))}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#080808] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progressRatio }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-full bg-gradient-to-r from-[#119447] to-[#F5BD12] origin-left rounded-full"
              />
            </div>
          </div>
        </motion.div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300"
              >
                {errorMsg}
              </motion.div>
            )}

            {/* Step 1: Service & Package */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-[#119447]" />
                <span>01. Select Service & Package</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Detailing Service *
                  </label>
                  <select
                    value={serviceId}
                    onChange={(e) => setServiceId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  >
                    {activeServices.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.duration})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Treatment Package
                  </label>
                  <select
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  >
                    {selectedService?.packages.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} — {formatPackagePrice(p.price, settings.currencySymbol)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </motion.div>

            {/* Step 2: Vehicle Details */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Car className="w-4 h-4 text-[#F5BD12]" />
                <span>02. Vehicle Details</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Vehicle Type *
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  >
                    {VEHICLE_TYPES.map((vt) => (
                      <option key={vt} value={vt}>
                        {vt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Vehicle Brand *
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleBrand}
                    onChange={(e) => setVehicleBrand(e.target.value)}
                    placeholder="e.g. Porsche, BMW, Mercedes"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Vehicle Model *
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    placeholder="e.g. 911 GT3, M340i, GLC"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Registration Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={vehicleReg}
                    onChange={(e) => setVehicleReg(e.target.value)}
                    placeholder="Plate / Reg No."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white uppercase focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>
              </div>
            </motion.div>

            {/* Step 3: Date & Available Time Slot */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Calendar className="w-4 h-4 text-[#119447]" />
                  <span>03. Preferred Date & Open Time Slot</span>
                </div>
                {loadingSlots && (
                  <span className="text-xs text-[#A5A5A5]">Checking bay availability...</span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Appointment Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Available Slots *
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {TIME_SLOTS.map((slot) => {
                      const isTaken = bookedSlots.includes(slot);
                      const isSelected = timeSlot === slot;
                      return (
                        <motion.button
                          key={slot}
                          type="button"
                          disabled={isTaken}
                          whileHover={isTaken ? undefined : { y: -1 }}
                          whileTap={isTaken ? undefined : { scale: 0.96 }}
                          onClick={() => setTimeSlot(slot)}
                          className={`relative py-2.5 px-3 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
                            isTaken
                              ? 'bg-[#080808] border-white/5 text-white/30 line-through cursor-not-allowed'
                              : isSelected
                                ? 'border-[#F5BD12] text-[#080808] font-semibold cursor-pointer'
                                : 'bg-[#080808] border-white/15 text-white hover:border-[#F5BD12]/60 cursor-pointer'
                          }`}
                        >
                          {isSelected && !isTaken && (
                            <motion.span
                              layoutId="booking-selected-slot"
                              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                              className="absolute inset-0 rounded-[7px] bg-[#F5BD12]"
                            />
                          )}
                          <span className="relative z-10">
                            {slot} {isTaken ? '(Booked)' : ''}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Step 4: Customer Details */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Clock className="w-4 h-4 text-[#F5BD12]" />
                <span>04. Your Contact Details</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone number"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#A5A5A5]">
                    Pickup / Home Address (Optional)
                  </label>
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="City / neighborhood"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#A5A5A5]">
                  Additional Requirements
                </label>
                <textarea
                  rows={3}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Mention swirl marks, stone chips, pet hair, or matte paint care instructions..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080808] border border-white/15 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
                />
              </div>
            </motion.div>
          </div>

          {/* Booking Summary Sidebar */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4"
          >
            <div className="sticky top-28 bg-[#151515] border border-white/10 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                Reservation Summary
              </h2>

              <div className="space-y-3 text-sm border-y border-white/10 py-4">
                <div className="flex justify-between gap-2">
                  <span className="text-[#A5A5A5]">Service</span>
                  <span className="text-white font-medium text-right">
                    {selectedService?.name}
                  </span>
                </div>
                {packageName && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A5A5A5]">Package</span>
                    <span className="text-white text-right">{packageName}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[#A5A5A5]">Vehicle</span>
                  <span className="text-white text-right">
                    {vehicleBrand || vehicleModel
                      ? `${vehicleBrand} ${vehicleModel}`.trim()
                      : vehicleType}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A5A5A5]">Schedule</span>
                  <span className="text-[#F5BD12] font-mono tabular-nums text-right">
                    {appointmentDate} {timeSlot ? `· ${timeSlot}` : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A5A5A5]">Estimated Duration</span>
                  <span className="text-white text-right">{selectedService?.duration}</span>
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={submitting}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                className="btn-gold-glow w-full py-3.5 rounded-lg bg-[#F5BD12] text-[#080808] font-semibold text-sm hover:bg-[#e5ae0b] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Reserving Bay Slot...' : 'Confirm Appointment'}
              </motion.button>

              <p className="text-xs text-[#A5A5A5] leading-relaxed">
                No advance payment required online. Our studio manager will confirm bay readiness
                and final quotation after inspecting your vehicle.
              </p>
            </div>
          </motion.div>
        </form>
      </div>
    </div>
  );
};
