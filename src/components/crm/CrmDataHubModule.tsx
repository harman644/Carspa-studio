import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Database,
  Download,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import { clearDemoCrmData, seedDemoCrmData } from '../../data/defaults';
import { exportToCsv } from '../../lib/csv';
import { formatCurrency } from '../../lib/whatsapp';
import { CrmTab } from '../../types/crm';

type DataDataset =
  | 'customers'
  | 'appointments'
  | 'leads'
  | 'quotations'
  | 'invoices'
  | 'inventory';

export const CrmDataHubModule: React.FC<{ onNavigateTab: (tab: CrmTab) => void }> = ({
  onNavigateTab,
}) => {
  const { settings, staffProfile, staffRole } = useStudio();
  const {
    customers,
    appointments,
    leads,
    quotations,
    invoices,
    inventory,
    loading,
    refreshAll,
  } = useCrmData();

  const isSalesOrAbove =
    staffRole === 'Super Admin' ||
    staffRole === 'Manager' ||
    staffRole === 'Sales Executive';

  const [dataset, setDataset] = useState<DataDataset>('customers');
  const [search, setSearch] = useState('');
  const [seeding, setSeeding] = useState(false);

  const hasDemoRecords =
    customers.some((c) => c.isDemo) ||
    leads.some((l) => l.isDemo) ||
    appointments.some((a) => a.isDemo);

  const handleLoadDemo = async () => {
    setSeeding(true);
    try {
      await seedDemoCrmData(staffProfile?.name || 'Admin');
      await refreshAll();
    } finally {
      setSeeding(false);
    }
  };

  const handleClearDemo = async () => {
    setSeeding(true);
    try {
      await clearDemoCrmData();
      await refreshAll();
    } finally {
      setSeeding(false);
    }
  };

  const datasets = useMemo(() => {
    const items: { id: DataDataset; label: string; count: number; targetTab: CrmTab }[] = [
      { id: 'customers', label: 'Customers', count: customers.length, targetTab: 'customers' },
      {
        id: 'appointments',
        label: 'Appointments',
        count: appointments.length,
        targetTab: 'appointments',
      },
    ];
    if (isSalesOrAbove) {
      items.push(
        { id: 'leads', label: 'Leads', count: leads.length, targetTab: 'leads' },
        {
          id: 'quotations',
          label: 'Quotations',
          count: quotations.length,
          targetTab: 'quotations',
        },
        { id: 'invoices', label: 'Invoices', count: invoices.length, targetTab: 'invoices' }
      );
    }
    items.push({
      id: 'inventory',
      label: 'Inventory',
      count: inventory.length,
      targetTab: 'inventory',
    });
    return items;
  }, [
    appointments.length,
    customers.length,
    inventory.length,
    invoices.length,
    isSalesOrAbove,
    leads.length,
    quotations.length,
  ]);

  const q = search.trim().toLowerCase();

  const filteredCustomers = useMemo(
    () =>
      customers.filter(
        (c) =>
          !q ||
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.vehicleBrand.toLowerCase().includes(q) ||
          c.vehicleModel.toLowerCase().includes(q) ||
          c.customerCode.toLowerCase().includes(q)
      ),
    [customers, q]
  );

  const filteredAppointments = useMemo(
    () =>
      appointments.filter(
        (a) =>
          !q ||
          a.bookingCode.toLowerCase().includes(q) ||
          a.customerName.toLowerCase().includes(q) ||
          a.serviceName.toLowerCase().includes(q) ||
          a.vehicleModel.toLowerCase().includes(q)
      ),
    [appointments, q]
  );

  const filteredLeads = useMemo(
    () =>
      leads.filter(
        (l) =>
          !q ||
          l.name.toLowerCase().includes(q) ||
          l.phone.toLowerCase().includes(q) ||
          (l.serviceInterest || '').toLowerCase().includes(q)
      ),
    [leads, q]
  );

  const filteredQuotations = useMemo(
    () =>
      quotations.filter(
        (qt) =>
          !q ||
          qt.quoteNumber.toLowerCase().includes(q) ||
          qt.customerName.toLowerCase().includes(q) ||
          qt.vehicleInfo.toLowerCase().includes(q)
      ),
    [q, quotations]
  );

  const filteredInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) =>
          !q ||
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          inv.vehicleInfo.toLowerCase().includes(q)
      ),
    [invoices, q]
  );

  const filteredInventory = useMemo(
    () =>
      inventory.filter(
        (it) =>
          !q ||
          it.name.toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q) ||
          it.supplier.toLowerCase().includes(q)
      ),
    [inventory, q]
  );

  const activeConfig = datasets.find((d) => d.id === dataset) || datasets[0];

  const handleExportCurrent = () => {
    if (dataset === 'customers') {
      exportToCsv(
        'carspaa-crm-customers.csv',
        ['Code', 'Name', 'Phone', 'Email', 'Vehicle', 'Reg', 'Bookings', 'Spend'],
        filteredCustomers.map((c) => [
          c.customerCode,
          c.fullName,
          c.phone,
          c.email || '',
          `${c.vehicleBrand} ${c.vehicleModel}`,
          c.vehicleReg || '',
          c.totalBookings,
          c.totalSpending,
        ])
      );
    } else if (dataset === 'appointments') {
      exportToCsv(
        'carspaa-crm-appointments.csv',
        ['Booking Code', 'Customer', 'Phone', 'Service', 'Date', 'Time', 'Status'],
        filteredAppointments.map((a) => [
          a.bookingCode,
          a.customerName,
          a.customerPhone,
          a.serviceName,
          a.appointmentDate,
          a.timeSlot,
          a.status,
        ])
      );
    } else if (dataset === 'leads') {
      exportToCsv(
        'carspaa-crm-leads.csv',
        ['Name', 'Phone', 'Source', 'Service Interest', 'Stage', 'Follow Up'],
        filteredLeads.map((l) => [
          l.name,
          l.phone,
          l.source,
          l.serviceInterest || '',
          l.stage,
          l.followUpDate || '',
        ])
      );
    } else if (dataset === 'invoices') {
      exportToCsv(
        'carspaa-crm-invoices.csv',
        ['Invoice #', 'Customer', 'Vehicle', 'Total', 'Paid', 'Balance', 'Status'],
        filteredInvoices.map((i) => [
          i.invoiceNumber,
          i.customerName,
          i.vehicleInfo,
          i.total,
          i.amountPaid,
          i.balanceDue,
          i.paymentStatus,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">CRM Data Hub</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Unified view of all customer profiles, bookings, leads, quotes, invoices, and studio
            inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hasDemoRecords ? (
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] disabled:opacity-60 cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Database className="w-3.5 h-3.5" />
              )}
              Load Sample CRM Data
            </button>
          ) : (
            <button
              type="button"
              disabled={seeding}
              onClick={handleClearDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-red-500/40 text-xs font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-60 cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              Clear Sample Data
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCurrent}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-white/15 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Dataset Switcher + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#151515] border border-white/10 rounded-lg">
          {datasets.map((d) => {
            const active = dataset === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDataset(d.id)}
                className={`relative px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer flex items-center gap-1.5 transition-colors ${
                  active ? 'text-[#080808] font-semibold' : 'text-[#A5A5A5] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="crm-hub-dataset-pill"
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-md bg-[#F5BD12]"
                  />
                )}
                <span className="relative z-10">{d.label}</span>
                <span
                  className={`relative z-10 font-mono text-[11px] tabular-nums ${
                    active ? 'text-[#080808]' : 'text-[#F5BD12]'
                  }`}
                >
                  ({d.count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#A5A5A5] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Filter ${activeConfig.label.toLowerCase()}...`}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#151515] border border-white/10 text-xs text-white focus:border-[#F5BD12] transition-colors focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab(activeConfig.targetTab)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-[#F5BD12] hover:text-[#F5BD12] transition-colors cursor-pointer"
          >
            Manage
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Unified Data Table */}
      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        {loading && customers.length === 0 && appointments.length === 0 ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 w-full rounded-lg skeleton-shimmer" />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={dataset}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-x-auto"
            >
          {dataset === 'customers' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">ID</th>
                  <th className="py-3.5 px-4 font-medium">Customer</th>
                  <th className="py-3.5 px-4 font-medium">Vehicle</th>
                  <th className="py-3.5 px-4 font-medium text-right">Bookings</th>
                  <th className="py-3.5 px-4 font-medium text-right">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4 font-mono text-xs text-[#F5BD12]">{c.customerCode}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{c.fullName}</p>
                      <p className="text-xs text-[#A5A5A5]">{c.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#D4D4D4]">
                      {c.vehicleBrand} {c.vehicleModel} {c.vehicleReg ? `(${c.vehicleReg})` : ''}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                      {c.totalBookings}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#119447]">
                      {formatCurrency(c.totalSpending, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset === 'appointments' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">Booking</th>
                  <th className="py-3.5 px-4 font-medium">Client & Vehicle</th>
                  <th className="py-3.5 px-4 font-medium">Service</th>
                  <th className="py-3.5 px-4 font-medium">Schedule</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredAppointments.map((a) => (
                  <tr key={a.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4 font-mono text-xs text-[#F5BD12]">{a.bookingCode}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{a.customerName}</p>
                      <p className="text-xs text-[#A5A5A5]">
                        {a.vehicleBrand} {a.vehicleModel} · {a.customerPhone}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-white">{a.serviceName}</td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#D4D4D4]">
                      {a.appointmentDate} · {a.timeSlot}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#119447] font-medium">{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset === 'leads' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">Lead</th>
                  <th className="py-3.5 px-4 font-medium">Vehicle & Interest</th>
                  <th className="py-3.5 px-4 font-medium">Source</th>
                  <th className="py-3.5 px-4 font-medium">Stage</th>
                  <th className="py-3.5 px-4 font-medium">Follow-up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredLeads.map((l) => (
                  <tr key={l.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{l.name}</p>
                      <p className="text-xs text-[#A5A5A5]">{l.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#D4D4D4]">
                      {l.serviceInterest || '—'} · {l.vehicleInfo || ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#A5A5A5]">{l.source}</td>
                    <td className="py-3 px-4 text-xs text-[#F5BD12] font-medium">{l.stage}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#A5A5A5]">
                      {l.followUpDate || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset === 'quotations' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">Quote #</th>
                  <th className="py-3.5 px-4 font-medium">Customer & Vehicle</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredQuotations.map((qt) => (
                  <tr key={qt.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4 font-mono text-xs text-[#F5BD12]">{qt.quoteNumber}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{qt.customerName}</p>
                      <p className="text-xs text-[#A5A5A5]">{qt.vehicleInfo}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-white">{qt.status}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#119447]">
                      {formatCurrency(qt.total, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset === 'invoices' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">Invoice #</th>
                  <th className="py-3.5 px-4 font-medium">Customer & Vehicle</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Total</th>
                  <th className="py-3.5 px-4 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4 font-mono text-xs text-[#F5BD12]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{inv.customerName}</p>
                      <p className="text-xs text-[#A5A5A5]">{inv.vehicleInfo}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-white">{inv.paymentStatus}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                      {formatCurrency(inv.total, settings.currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5BD12]">
                      {formatCurrency(inv.balanceDue, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dataset === 'inventory' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">Product</th>
                  <th className="py-3.5 px-4 font-medium">Category</th>
                  <th className="py-3.5 px-4 font-medium">Supplier</th>
                  <th className="py-3.5 px-4 font-medium text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredInventory.map((it) => (
                  <tr key={it.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4 font-medium text-white">{it.name}</td>
                    <td className="py-3 px-4 text-xs text-[#D4D4D4]">{it.category}</td>
                    <td className="py-3 px-4 text-xs text-[#A5A5A5]">{it.supplier}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5BD12]">
                      {it.quantity} {it.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {((dataset === 'customers' && filteredCustomers.length === 0) ||
            (dataset === 'appointments' && filteredAppointments.length === 0) ||
            (dataset === 'leads' && filteredLeads.length === 0) ||
            (dataset === 'quotations' && filteredQuotations.length === 0) ||
            (dataset === 'invoices' && filteredInvoices.length === 0) ||
            (dataset === 'inventory' && filteredInventory.length === 0)) && (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#A5A5A5]">
                No {activeConfig.label.toLowerCase()} records found yet.
              </p>
              {!hasDemoRecords && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleLoadDemo}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  Load Sample CRM Data
                </button>
              )}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};
