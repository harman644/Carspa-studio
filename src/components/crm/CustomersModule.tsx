import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  Download,
  Edit3,
  Eye,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import { exportToCsv } from '../../lib/csv';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { formatCurrency } from '../../lib/whatsapp';
import { Customer } from '../../types/crm';
import { StudioMap } from '../common/StudioMap';

export const CustomersModule: React.FC = () => {
  const { settings, staffRole } = useStudio();
  const { customers, appointments, invoices, loading, refreshAll, logActivity, deleteRecord } =
    useCrmData();

  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('All');
  const [showMap, setShowMap] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Partial<Customer> | null>(null);
  const [saving, setSaving] = useState(false);

  const canDelete = staffRole === 'Super Admin' || staffRole === 'Manager';
  const canEdit = staffRole !== 'Detailing Technician';

  const brands = useMemo(
    () => ['All', ...Array.from(new Set(customers.map((c) => c.vehicleBrand).filter(Boolean)))],
    [customers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (brandFilter !== 'All' && c.vehicleBrand !== brandFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        c.vehicleBrand.toLowerCase().includes(q) ||
        c.vehicleModel.toLowerCase().includes(q) ||
        (c.vehicleReg || '').toLowerCase().includes(q) ||
        c.customerCode.toLowerCase().includes(q)
      );
    });
  }, [brandFilter, customers, search]);

  const handleOpenNew = () => {
    setEditingCustomer({
      customerCode: `CS-${Date.now().toString().slice(-5)}`,
      fullName: '',
      phone: '',
      email: '',
      address: '',
      lat: settings.lat,
      lng: settings.lng,
      vehicleBrand: '',
      vehicleModel: '',
      vehicleReg: '',
      notes: '',
      birthday: '',
      totalBookings: 0,
      totalSpending: 0,
      lifetimeValue: 0,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    setSaving(true);
    try {
      const payload = {
        customerCode: (editingCustomer.customerCode || `CS-${Date.now().toString().slice(-5)}`).slice(0, 30),
        fullName: (editingCustomer.fullName || '').trim().slice(0, 120),
        phone: (editingCustomer.phone || '').trim().slice(0, 40),
        email: (editingCustomer.email || '').trim().slice(0, 120),
        address: (editingCustomer.address || '').trim().slice(0, 240),
        lat: Number(editingCustomer.lat) || settings.lat,
        lng: Number(editingCustomer.lng) || settings.lng,
        vehicleBrand: (editingCustomer.vehicleBrand || '').trim().slice(0, 60),
        vehicleModel: (editingCustomer.vehicleModel || '').trim().slice(0, 80),
        vehicleReg: (editingCustomer.vehicleReg || '').trim().toUpperCase().slice(0, 30),
        notes: (editingCustomer.notes || '').trim().slice(0, 1500),
        birthday: (editingCustomer.birthday || '').trim().slice(0, 20),
        totalBookings: Number(editingCustomer.totalBookings) || 0,
        totalSpending: Number(editingCustomer.totalSpending) || 0,
        lastServiceDate: editingCustomer.lastServiceDate || '',
        lifetimeValue: Number(editingCustomer.lifetimeValue) || Number(editingCustomer.totalSpending) || 0,
      };

      if (editingCustomer.id) {
        await updateDoc(doc(db, 'customers', editingCustomer.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        await logActivity('Updated Customer', 'Customer', payload.fullName, editingCustomer.id);
      } else {
        const ref = await addDoc(collection(db, 'customers'), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Created Customer', 'Customer', payload.fullName, ref.id);
      }
      setEditingCustomer(null);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'customers');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      'carspaa-customers.csv',
      [
        'Customer ID',
        'Full Name',
        'Phone',
        'Email',
        'Address',
        'Vehicle Brand',
        'Vehicle Model',
        'Registration',
        'Total Bookings',
        'Total Spending',
        'Lifetime Value',
        'Last Service Date',
      ],
      filtered.map((c) => [
        c.customerCode,
        c.fullName,
        c.phone,
        c.email || '',
        c.address || '',
        c.vehicleBrand,
        c.vehicleModel,
        c.vehicleReg || '',
        c.totalBookings,
        c.totalSpending,
        c.lifetimeValue,
        c.lastServiceDate || '',
      ])
    );
  };

  const mapMarkers = useMemo(() => {
    const custPins = filtered
      .filter((c) => typeof c.lat === 'number' && typeof c.lng === 'number')
      .map((c) => ({
        id: c.id,
        title: c.fullName,
        subtitle: `${c.vehicleBrand} ${c.vehicleModel}`,
        address: c.address,
        lat: c.lat as number,
        lng: c.lng as number,
      }));
    return [
      {
        id: 'studio-hq',
        title: settings.businessName,
        subtitle: 'Studio Location',
        address: settings.address,
        lat: settings.lat,
        lng: settings.lng,
        isPrimary: true,
      },
      ...custPins,
    ];
  }, [filtered, settings]);

  const customerHistory = useMemo(() => {
    if (!selectedCustomer) return { appts: [], invs: [] };
    const appts = appointments.filter(
      (a) =>
        a.customerId === selectedCustomer.id ||
        a.customerPhone === selectedCustomer.phone
    );
    const invs = invoices.filter(
      (i) =>
        i.customerId === selectedCustomer.id ||
        i.customerPhone === selectedCustomer.phone
    );
    return { appts, invs };
  }, [appointments, invoices, selectedCustomer]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Customer Database</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Complete vehicle profiles, lifetime value, service history, and location pins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
              showMap
                ? 'bg-[#119447] border-[#119447] text-white'
                : 'bg-[#151515] border-white/15 text-white hover:bg-white/5'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {showMap ? 'Hide Customer Map' : 'Customer Map'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-white/15 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleOpenNew}
              className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Customer
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#A5A5A5] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, ID, vehicle model, or registration..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#151515] border border-white/10 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
          />
        </div>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg bg-[#151515] border border-white/10 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
        >
          {brands.map((b) => (
            <option key={b} value={b}>
              {b === 'All' ? 'All Vehicle Brands' : b}
            </option>
          ))}
        </select>
      </div>

      {/* Customer Locations Map */}
      <AnimatePresence>
        {showMap && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2"
          >
            <p className="text-xs text-[#A5A5A5]">
              Green pin marks {settings.businessName}; gold pins mark stored customer addresses.
              Click any pin for navigation directions.
            </p>
            <StudioMap
              center={{ lat: settings.lat, lng: settings.lng }}
              markers={mapMarkers}
              heightClass="h-[360px]"
              zoom={12}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customers Table */}
      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">ID</th>
                <th className="py-3.5 px-4 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Vehicle</th>
                <th className="py-3.5 px-4 font-medium text-right">Bookings</th>
                <th className="py-3.5 px-4 font-medium text-right">Total Spend</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {loading && customers.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 6 }).map((__, colIdx) => (
                      <td key={colIdx} className="py-3.5 px-4">
                        <div className="h-4 w-full max-w-[140px] rounded skeleton-shimmer" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                filtered.map((cust) => (
                <tr key={cust.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                  <td className="py-3 px-4 font-mono text-xs text-[#F5BD12] tabular-nums whitespace-nowrap">
                    {cust.customerCode}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-white">
                      {cust.fullName}
                      {cust.isDemo && (
                        <span className="ml-2 text-[11px] text-[#F5BD12]">Demo</span>
                      )}
                    </p>
                    <p className="text-xs text-[#A5A5A5]">{cust.phone}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-white">
                      {cust.vehicleBrand} {cust.vehicleModel}
                    </p>
                    <p className="text-xs font-mono text-[#A5A5A5]">
                      {cust.vehicleReg || 'No Reg'}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                    {cust.totalBookings}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#119447]">
                    {formatCurrency(cust.totalSpending, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        title="View Profile"
                        onClick={() => setSelectedCustomer(cust)}
                        className="p-1.5 rounded-md hover:bg-white/10 text-[#A5A5A5] hover:text-white cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          title="Edit Customer"
                          onClick={() => setEditingCustomer(cust)}
                          className="p-1.5 rounded-md hover:bg-white/10 text-[#A5A5A5] hover:text-[#F5BD12] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          title="Delete Customer"
                          onClick={() => deleteRecord('customers', cust.id)}
                          className="p-1.5 rounded-md hover:bg-red-500/10 text-[#A5A5A5] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-10 text-center text-sm text-[#A5A5A5]">
              No customer records match your filter. Click Add Customer or load Demo CRM Data.
            </div>
          )}
        </div>
      </div>

      {/* Customer Profile Drawer */}
      <AnimatePresence>
        {selectedCustomer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
            onClick={() => setSelectedCustomer(null)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl bg-[#151515] border-l border-white/10 h-full overflow-y-auto p-6 space-y-6"
            >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="font-mono text-xs text-[#F5BD12]">
                  {selectedCustomer.customerCode}
                </p>
                <h2 className="font-display text-xl font-bold text-white mt-0.5">
                  {selectedCustomer.fullName}
                </h2>
                <p className="text-xs text-[#A5A5A5]">
                  {selectedCustomer.phone} · {selectedCustomer.email || 'No email'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-2 rounded-lg text-[#A5A5A5] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10">
                <p className="text-xs text-[#A5A5A5]">Bookings</p>
                <p className="font-mono text-lg font-semibold text-white tabular-nums mt-1">
                  {selectedCustomer.totalBookings}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10">
                <p className="text-xs text-[#A5A5A5]">Total Spend</p>
                <p className="font-mono text-lg font-semibold text-[#119447] tabular-nums mt-1">
                  {formatCurrency(selectedCustomer.totalSpending, settings.currencySymbol)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10">
                <p className="text-xs text-[#A5A5A5]">LTV</p>
                <p className="font-mono text-lg font-semibold text-[#F5BD12] tabular-nums mt-1">
                  {formatCurrency(selectedCustomer.lifetimeValue, settings.currencySymbol)}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm bg-[#080808] border border-white/10 rounded-xl p-4">
              <p>
                <span className="text-[#A5A5A5]">Vehicle: </span>
                <span className="text-white font-medium">
                  {selectedCustomer.vehicleBrand} {selectedCustomer.vehicleModel} (
                  {selectedCustomer.vehicleReg || 'N/A'})
                </span>
              </p>
              <p>
                <span className="text-[#A5A5A5]">Address: </span>
                <span className="text-white">{selectedCustomer.address || 'Not set'}</span>
              </p>
              <p>
                <span className="text-[#A5A5A5]">Birthday: </span>
                <span className="text-white">{selectedCustomer.birthday || 'Not set'}</span>
              </p>
              <p>
                <span className="text-[#A5A5A5]">Notes: </span>
                <span className="text-[#D4D4D4]">{selectedCustomer.notes || 'None'}</span>
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-white">
                Service & Appointment History ({customerHistory.appts.length})
              </h3>
              {customerHistory.appts.length === 0 ? (
                <p className="text-xs text-[#A5A5A5]">No recorded appointments yet.</p>
              ) : (
                <div className="space-y-2">
                  {customerHistory.appts.map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-lg bg-[#080808] border border-white/10 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="text-white font-medium">{a.serviceName}</p>
                        <p className="text-[#A5A5A5]">
                          {a.appointmentDate} · {a.timeSlot}
                        </p>
                      </div>
                      <span className="font-mono text-[#F5BD12]">{a.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-white">
                Invoices ({customerHistory.invs.length})
              </h3>
              {customerHistory.invs.length === 0 ? (
                <p className="text-xs text-[#A5A5A5]">No invoices issued yet.</p>
              ) : (
                <div className="space-y-2">
                  {customerHistory.invs.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-3 rounded-lg bg-[#080808] border border-white/10 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-mono text-white">{inv.invoiceNumber}</p>
                        <p className="text-[#A5A5A5]">{inv.paymentStatus}</p>
                      </div>
                      <span className="font-mono text-[#119447] tabular-nums">
                        {formatCurrency(inv.total, settings.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Customer Modal */}
      <AnimatePresence>
        {editingCustomer && (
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
              onSubmit={handleSave}
              className="max-w-2xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingCustomer.id ? 'Edit Customer' : 'New Customer Profile'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="p-1.5 rounded-lg text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Full Name *</label>
                <input
                  required
                  value={editingCustomer.fullName || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, fullName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Phone *</label>
                <input
                  required
                  value={editingCustomer.phone || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Email</label>
                <input
                  type="email"
                  value={editingCustomer.email || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, email: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Birthday</label>
                <input
                  type="date"
                  value={editingCustomer.birthday || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, birthday: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Brand *</label>
                <input
                  required
                  value={editingCustomer.vehicleBrand || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, vehicleBrand: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Model *</label>
                <input
                  required
                  value={editingCustomer.vehicleModel || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, vehicleModel: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Registration No.</label>
                <input
                  value={editingCustomer.vehicleReg || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, vehicleReg: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white uppercase"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Address</label>
                <input
                  value={editingCustomer.address || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, address: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Map Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={editingCustomer.lat ?? settings.lat}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, lat: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Map Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={editingCustomer.lng ?? settings.lng}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, lng: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Customer Notes</label>
              <textarea
                rows={3}
                value={editingCustomer.notes || ''}
                onChange={(e) =>
                  setEditingCustomer({ ...editingCustomer, notes: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
