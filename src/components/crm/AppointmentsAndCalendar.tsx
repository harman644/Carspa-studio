import React, { useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  MessageCircle,
  Navigation,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { buildWhatsAppUrl } from '../../lib/whatsapp';
import { Appointment, BookingStatus } from '../../types/crm';

const BOOKING_STATUSES: BookingStatus[] = [
  'New',
  'Confirmed',
  'Pending',
  'In Progress',
  'Completed',
  'Cancelled',
];

const TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM',
];

export const AppointmentsModule: React.FC<{
  onCreateInvoiceFromAppt?: (appt: Appointment) => void;
}> = ({ onCreateInvoiceFromAppt }) => {
  const { settings, services, staffRole } = useStudio();
  const { appointments, staffList, refreshAll, logActivity, deleteRecord } = useCrmData();

  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Appointment> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canDelete = staffRole === 'Super Admin' || staffRole === 'Manager';
  const canCreate = staffRole !== 'Detailing Technician';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.bookingCode.toLowerCase().includes(q) ||
        a.customerName.toLowerCase().includes(q) ||
        a.customerPhone.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q) ||
        a.vehicleBrand.toLowerCase().includes(q) ||
        a.vehicleModel.toLowerCase().includes(q)
      );
    });
  }, [appointments, search, statusFilter]);

  const handleQuickStatus = async (appt: Appointment, newStatus: BookingStatus) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'appointments', appt.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      if (newStatus === 'Cancelled') {
        const slotKey = `${appt.appointmentDate}_${appt.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
        batch.delete(doc(db, 'availability', slotKey));
      }
      await batch.commit();
      await logActivity(
        `Status -> ${newStatus}`,
        'Appointment',
        `${appt.bookingCode} (${appt.customerName})`,
        appt.id
      );
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${appt.id}`);
    }
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setErrorMsg(null);
    setSaving(true);

    try {
      const assigned = staffList.find((s) => s.id === editing.assignedStaffId);
      const dateStr = editing.appointmentDate || new Date().toISOString().slice(0, 10);
      const slotStr = editing.timeSlot || TIME_SLOTS[0];
      const slotKey = `${dateStr}_${slotStr.replace(/[^a-zA-Z0-9]/g, '')}`;

      // Check double booking if creating or changing date/slot
      const existingAppt = editing.id
        ? appointments.find((a) => a.id === editing.id)
        : undefined;
      const scheduleChanged =
        !existingAppt ||
        existingAppt.appointmentDate !== dateStr ||
        existingAppt.timeSlot !== slotStr;

      if (scheduleChanged && editing.status !== 'Cancelled') {
        const check = await getDocs(
          query(
            collection(db, 'availability'),
            where('date', '==', dateStr),
            where('timeSlot', '==', slotStr),
            limit(1)
          )
        );
        if (!check.empty) {
          const conflictId = (check.docs[0].data() as { appointmentId: string }).appointmentId;
          if (conflictId !== editing.id) {
            setErrorMsg(`Slot ${dateStr} · ${slotStr} is already booked.`);
            setSaving(false);
            return;
          }
        }
      }

      const payload = {
        bookingCode: editing.bookingCode || `CS-${Date.now().toString().slice(-6)}`,
        customerName: (editing.customerName || '').trim().slice(0, 120),
        customerPhone: (editing.customerPhone || '').trim().slice(0, 40),
        customerEmail: (editing.customerEmail || '').trim().slice(0, 120),
        customerAddress: (editing.customerAddress || '').trim().slice(0, 240),
        serviceName: editing.serviceName || services[0]?.name || 'Ceramic Coating',
        packageName: editing.packageName || '',
        vehicleType: editing.vehicleType || 'Sedan',
        vehicleBrand: (editing.vehicleBrand || '').trim().slice(0, 60),
        vehicleModel: (editing.vehicleModel || '').trim().slice(0, 80),
        vehicleReg: (editing.vehicleReg || '').trim().toUpperCase().slice(0, 30),
        appointmentDate: dateStr,
        timeSlot: slotStr,
        durationMinutes: Number(editing.durationMinutes) || 120,
        status: (editing.status || 'Confirmed') as BookingStatus,
        ...(assigned ? { assignedStaffId: assigned.id, assignedStaffName: assigned.name } : {}),
        requirements: (editing.requirements || '').trim().slice(0, 1000),
        internalNotes: (editing.internalNotes || '').trim().slice(0, 1500),
        estimatedAmount: Number(editing.estimatedAmount) || 0,
      };

      const batch = writeBatch(db);
      if (editing.id) {
        batch.update(doc(db, 'appointments', editing.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        if (existingAppt && scheduleChanged) {
          const oldKey = `${existingAppt.appointmentDate}_${existingAppt.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
          batch.delete(doc(db, 'availability', oldKey));
        }
        if (payload.status !== 'Cancelled') {
          batch.set(doc(db, 'availability', slotKey), {
            date: dateStr,
            timeSlot: slotStr,
            appointmentId: editing.id,
            status: 'Booked',
            createdAt: serverTimestamp(),
          });
        }
      } else {
        const apptRef = doc(collection(db, 'appointments'));
        batch.set(apptRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (payload.status !== 'Cancelled') {
          batch.set(doc(db, 'availability', slotKey), {
            date: dateStr,
            timeSlot: slotStr,
            appointmentId: apptRef.id,
            status: 'Booked',
            createdAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      await logActivity(
        editing.id ? 'Updated Appointment' : 'Created Appointment',
        'Appointment',
        `${payload.bookingCode} · ${payload.customerName}`
      );
      setEditing(null);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'appointments');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Appointment Management
          </h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Accept, assign technicians, reschedule without double bookings, and notify clients.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setEditing({
                bookingCode: `CS-${Date.now().toString().slice(-6)}`,
                customerName: '',
                customerPhone: '',
                serviceName: services[0]?.name || 'Ceramic Coating',
                vehicleType: 'Sedan',
                vehicleBrand: '',
                vehicleModel: '',
                appointmentDate: new Date().toISOString().slice(0, 10),
                timeSlot: TIME_SLOTS[0],
                durationMinutes: 120,
                status: 'Confirmed',
              });
            }}
            className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Booking
          </button>
        )}
      </div>

      {/* Status Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#151515] border border-white/10 rounded-lg">
          {(['All', ...BOOKING_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`relative px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                statusFilter === st ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
              }`}
            >
              {statusFilter === st && (
                <motion.span
                  layoutId="appt-status-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-md bg-[#F5BD12]"
                />
              )}
              <span className="relative z-10">{st}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#A5A5A5] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, client, vehicle..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#151515] border border-white/10 text-xs text-white focus:border-[#F5BD12] focus:outline-none"
          />
        </div>
      </div>

      {/* Appointments Table */}
      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">Booking</th>
                <th className="py-3.5 px-4 font-medium">Customer & Vehicle</th>
                <th className="py-3.5 px-4 font-medium">Service</th>
                <th className="py-3.5 px-4 font-medium">Schedule</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((appt) => {
                const whatsappHref = buildWhatsAppUrl(
                  appt.customerPhone,
                  appt.status === 'Completed'
                    ? `Hello ${appt.customerName}, your ${appt.vehicleBrand} ${appt.vehicleModel} (${appt.bookingCode}) is ready for pickup at ${settings.businessName}!`
                    : `Hello ${appt.customerName}, reminder from ${settings.businessName}: your ${appt.serviceName} appointment (${appt.bookingCode}) is scheduled for ${appt.appointmentDate} at ${appt.timeSlot}.`
                );

                return (
                  <tr key={appt.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4 font-mono text-xs text-[#F5BD12] tabular-nums whitespace-nowrap">
                      {appt.bookingCode}
                      {appt.assignedStaffName && (
                        <p className="font-sans text-[11px] text-[#A5A5A5] mt-0.5">
                          Tech: {appt.assignedStaffName}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{appt.customerName}</p>
                      <p className="text-xs text-[#A5A5A5]">
                        {appt.vehicleBrand} {appt.vehicleModel} · {appt.customerPhone}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-white">{appt.serviceName}</p>
                      {appt.packageName && (
                        <p className="text-xs text-[#A5A5A5]">{appt.packageName}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      <p className="text-white">{appt.appointmentDate}</p>
                      <p className="text-[#A5A5A5]">{appt.timeSlot}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={appt.status}
                        onChange={(e) =>
                          handleQuickStatus(appt, e.target.value as BookingStatus)
                        }
                        className="px-2.5 py-1 rounded bg-[#080808] border border-white/15 text-xs text-white"
                      >
                        {BOOKING_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {appt.status === 'New' && (
                          <button
                            type="button"
                            title="Accept Booking"
                            onClick={() => handleQuickStatus(appt, 'Confirmed')}
                            className="p-1.5 rounded bg-[#119447]/20 text-[#119447] hover:bg-[#119447] hover:text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Send WhatsApp Reminder"
                          className="p-1.5 rounded hover:bg-white/10 text-[#119447]"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                        {appt.customerAddress && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(appt.customerAddress)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Directions to Customer"
                            className="p-1.5 rounded hover:bg-white/10 text-[#A5A5A5] hover:text-white"
                          >
                            <Navigation className="w-4 h-4" />
                          </a>
                        )}
                        {onCreateInvoiceFromAppt && canCreate && (
                          <button
                            type="button"
                            title="Create Invoice"
                            onClick={() => onCreateInvoiceFromAppt(appt)}
                            className="p-1.5 rounded hover:bg-white/10 text-[#F5BD12] cursor-pointer"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setEditing(appt);
                          }}
                          className="text-xs text-white hover:text-[#F5BD12] px-1.5 cursor-pointer"
                        >
                          Manage
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deleteRecord('appointments', appt.id)}
                            className="p-1.5 rounded hover:bg-red-500/10 text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-10 text-center text-sm text-[#A5A5A5]">
              No appointments found matching this filter.
            </div>
          )}
        </div>
      </div>

      {/* Edit / Manage Appointment Modal */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={handleSaveAppointment}
              className="max-w-2xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                {editing.id ? `Manage Booking ${editing.bookingCode}` : 'Create Appointment'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Customer Name *</label>
                <input
                  required
                  disabled={!canCreate}
                  value={editing.customerName || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, customerName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Phone *</label>
                <input
                  required
                  disabled={!canCreate}
                  value={editing.customerPhone || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, customerPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Brand *</label>
                <input
                  required
                  disabled={!canCreate}
                  value={editing.vehicleBrand || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, vehicleBrand: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Model *</label>
                <input
                  required
                  disabled={!canCreate}
                  value={editing.vehicleModel || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, vehicleModel: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Service</label>
                <select
                  disabled={!canCreate}
                  value={editing.serviceName || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, serviceName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Assigned Staff</label>
                <select
                  disabled={!canCreate}
                  value={editing.assignedStaffId || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, assignedStaffId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                >
                  <option value="">Unassigned</option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Appointment Date</label>
                <input
                  type="date"
                  disabled={!canCreate}
                  value={editing.appointmentDate || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, appointmentDate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Time Slot</label>
                <select
                  disabled={!canCreate}
                  value={editing.timeSlot || TIME_SLOTS[0]}
                  onChange={(e) => setEditing({ ...editing, timeSlot: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                >
                  {TIME_SLOTS.map((sl) => (
                    <option key={sl} value={sl}>
                      {sl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Status</label>
                <select
                  value={editing.status || 'Confirmed'}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as BookingStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  {BOOKING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">
                  Customer Address
                </label>
                <input
                  disabled={!canCreate}
                  value={editing.customerAddress || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, customerAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Internal Bay Notes</label>
              <textarea
                rows={3}
                value={editing.internalNotes || ''}
                onChange={(e) =>
                  setEditing({ ...editing, internalNotes: e.target.value })
                }
                placeholder="Paint readings, technician notes, curing bay assignment..."
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Appointment'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const CalendarModule: React.FC = () => {
  const { appointments, refreshAll, logActivity } = useCrmData();
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const shiftDate = (days: number) => {
    const d = new Date(anchorDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    setAnchorDate(d.toISOString().slice(0, 10));
  };

  const weekDates = useMemo(() => {
    const base = new Date(anchorDate + 'T00:00:00');
    const dayIdx = base.getDay();
    const mondayOffset = dayIdx === 0 ? -6 : 1 - dayIdx;
    const monday = new Date(base);
    monday.setDate(base.getDate() + mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + i);
      return dt.toISOString().slice(0, 10);
    });
  }, [anchorDate]);

  const monthDates = useMemo(() => {
    const base = new Date(anchorDate + 'T00:00:00');
    const year = base.getFullYear();
    const month = base.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dt = new Date(year, month, i + 1);
      return dt.toISOString().slice(0, 10);
    });
  }, [anchorDate]);

  const handleDropToDate = async (targetDate: string) => {
    if (!draggingId) return;
    const appt = appointments.find((a) => a.id === draggingId);
    setDraggingId(null);
    if (!appt || appt.appointmentDate === targetDate) return;

    setFeedback(null);
    try {
      const slotKey = `${targetDate}_${appt.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
      const conflict = await getDocs(
        query(
          collection(db, 'availability'),
          where('date', '==', targetDate),
          where('timeSlot', '==', appt.timeSlot),
          limit(1)
        )
      );
      if (!conflict.empty) {
        setFeedback(`Cannot reschedule ${appt.bookingCode}: ${targetDate} ${appt.timeSlot} is occupied.`);
        return;
      }

      const oldKey = `${appt.appointmentDate}_${appt.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
      const batch = writeBatch(db);
      batch.update(doc(db, 'appointments', appt.id), {
        appointmentDate: targetDate,
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'availability', oldKey));
      batch.set(doc(db, 'availability', slotKey), {
        date: targetDate,
        timeSlot: appt.timeSlot,
        appointmentId: appt.id,
        status: 'Booked',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await logActivity(
        'Rescheduled Appointment',
        'Calendar',
        `${appt.bookingCode} moved to ${targetDate}`
      );
      setFeedback(`Rescheduled ${appt.bookingCode} to ${targetDate}.`);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${appt.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Studio Bay Calendar</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Daily, weekly, and monthly schedules. Drag any appointment card onto another date to
            reschedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-[#151515] border border-white/10 rounded-lg">
            {(['day', 'week', 'month'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`relative px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                  viewMode === m ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
                }`}
              >
                {viewMode === m && (
                  <motion.span
                    layoutId="cal-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-[#F5BD12]"
                  />
                )}
                <span className="relative z-10">{m}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#151515] border border-white/10 rounded-lg p-1">
            <button
              type="button"
              onClick={() => shiftDate(viewMode === 'day' ? -1 : viewMode === 'week' ? -7 : -30)}
              className="p-1.5 text-[#A5A5A5] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="bg-transparent text-xs font-mono text-white px-2 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => shiftDate(viewMode === 'day' ? 1 : viewMode === 'week' ? 7 : 30)}
              className="p-1.5 text-[#A5A5A5] hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3 rounded-lg bg-[#151515] border border-[#F5BD12]/40 text-xs text-[#F5BD12] flex items-center justify-between"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
      {viewMode === 'day' && (
        <motion.div
          key="day"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="bg-[#151515] border border-white/10 rounded-xl p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <CalendarIcon className="w-4 h-4 text-[#F5BD12]" />
            <span className="font-mono">{anchorDate}</span>
          </div>
          <div className="divide-y divide-white/10">
            {TIME_SLOTS.map((slot) => {
              const slotAppts = appointments.filter(
                (a) => a.appointmentDate === anchorDate && a.timeSlot === slot
              );
              return (
                <div key={slot} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="w-28 font-mono text-xs text-[#A5A5A5] tabular-nums shrink-0">
                    {slot}
                  </div>
                  <div className="flex-1 flex flex-wrap gap-2">
                    {slotAppts.length === 0 ? (
                      <span className="text-xs text-white/30">Open Bay Slot</span>
                    ) : (
                      slotAppts.map((a) => (
                        <div
                          key={a.id}
                          className="px-3 py-2 rounded-lg bg-[#080808] border border-[#119447]/50 text-xs"
                        >
                          <p className="font-semibold text-white">
                            {a.customerName} · {a.serviceName}
                          </p>
                          <p className="text-[#A5A5A5]">
                            {a.vehicleBrand} {a.vehicleModel} ({a.status})
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {viewMode === 'week' && (
        <motion.div
          key="week"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 md:grid-cols-7 gap-3"
        >
          {weekDates.map((d) => {
            const dayAppts = appointments.filter((a) => a.appointmentDate === d);
            return (
              <div
                key={d}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropToDate(d)}
                className="bg-[#151515] border border-white/10 rounded-xl p-3 min-h-[240px] space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-mono text-xs text-white tabular-nums">{d}</span>
                  <span className="text-[11px] font-mono text-[#F5BD12]">
                    {dayAppts.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {dayAppts.map((a) => (
                    <div
                      key={a.id}
                      draggable
                      onDragStart={() => setDraggingId(a.id)}
                      className="p-2.5 rounded-lg bg-[#080808] border border-white/10 hover:border-[#F5BD12]/60 cursor-grab text-xs space-y-1"
                    >
                      <p className="font-mono text-[11px] text-[#F5BD12]">{a.timeSlot}</p>
                      <p className="font-medium text-white truncate">{a.customerName}</p>
                      <p className="text-[#A5A5A5] truncate">{a.serviceName}</p>
                      <p className="text-[11px] text-[#119447]">{a.status}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </motion.div>
      )}

      {viewMode === 'month' && (
        <motion.div
          key="month"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5"
        >
          {monthDates.map((d) => {
            const dayAppts = appointments.filter((a) => a.appointmentDate === d);
            return (
              <div
                key={d}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropToDate(d)}
                className="bg-[#151515] border border-white/10 rounded-lg p-2.5 min-h-[110px] space-y-1.5"
              >
                <p className="font-mono text-[11px] text-[#A5A5A5] tabular-nums">{d.slice(8)}</p>
                {dayAppts.map((a) => (
                  <div
                    key={a.id}
                    draggable
                    onDragStart={() => setDraggingId(a.id)}
                    className="px-2 py-1 rounded bg-[#080808] border border-white/10 text-[11px] truncate cursor-grab text-white"
                    title={`${a.timeSlot} - ${a.customerName} (${a.serviceName})`}
                  >
                    {a.timeSlot} {a.customerName}
                  </div>
                ))}
              </div>
            );
          })}
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
