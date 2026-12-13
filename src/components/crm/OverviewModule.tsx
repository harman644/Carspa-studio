import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion } from 'motion/react';
import {
  CalendarCheck,
  CheckCircle2,
  Database,
  IndianRupee,
  Loader2,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import { clearDemoCrmData, seedDemoCrmData } from '../../data/defaults';
import { formatCurrency } from '../../lib/whatsapp';
import { CrmTab } from '../../types/crm';

const AnimatedMetricNumber: React.FC<{
  value: number;
  formatter?: (val: number) => string;
}> = ({ value, formatter }) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = value;
    const controls = animate(startVal, value, {
      duration: 0.65,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value]);

  return <>{formatter ? formatter(display) : display}</>;
};

export const OverviewModule: React.FC<{ onNavigateTab: (tab: CrmTab) => void }> = ({
  onNavigateTab,
}) => {
  const { settings, staffProfile } = useStudio();
  const {
    customers,
    leads,
    appointments,
    invoices,
    activities,
    loading,
    refreshAll,
  } = useCrmData();

  const [seeding, setSeeding] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const metrics = useMemo(() => {
    const newLeads = leads.filter((l) => l.stage === 'New Lead').length;
    const todaysAppts = appointments.filter((a) => a.appointmentDate === todayIso).length;
    const pendingBookings = appointments.filter((a) =>
      ['New', 'Pending'].includes(a.status)
    ).length;
    const completedServices = appointments.filter((a) => a.status === 'Completed').length;

    const monthlyRevenue = invoices.reduce((acc, inv) => {
      const dateStr = inv.dueDate || '';
      if (!dateStr || dateStr.startsWith(currentMonth)) {
        return acc + (inv.amountPaid || 0);
      }
      return acc;
    }, 0);

    const outstandingPayments = invoices.reduce(
      (acc, inv) => acc + (inv.balanceDue || 0),
      0
    );

    const convertedLeads = leads.filter((l) => l.stage === 'Converted').length;
    const conversionRate =
      leads.length > 0 ? Math.round((convertedLeads / leads.length) * 100) : 0;

    return {
      totalCustomers: customers.length,
      newLeads,
      totalAppointments: appointments.length,
      todaysAppts,
      pendingBookings,
      completedServices,
      monthlyRevenue,
      outstandingPayments,
      conversionRate,
    };
  }, [appointments, currentMonth, customers.length, invoices, leads, todayIso]);

  const serviceBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const appt of appointments) {
      counts[appt.serviceName] = (counts[appt.serviceName] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [appointments]);

  const pipelineBreakdown = useMemo(() => {
    const stages = [
      'New Lead',
      'Contacted',
      'Interested',
      'Quotation Sent',
      'Follow-up',
      'Converted',
    ];
    return stages.map((st) => ({
      stage: st,
      count: leads.filter((l) => l.stage === st).length,
    }));
  }, [leads]);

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

  const kpiCards = [
    {
      label: 'Total Customers',
      rawValue: metrics.totalCustomers,
      formatter: (v: number) => String(v),
      icon: Users,
      accent: 'text-white',
      tab: 'customers' as CrmTab,
    },
    {
      label: 'New Leads',
      rawValue: metrics.newLeads,
      formatter: (v: number) => String(v),
      icon: UserPlus,
      accent: 'text-[#F5BD12]',
      tab: 'leads' as CrmTab,
    },
    {
      label: 'Total Appointments',
      rawValue: metrics.totalAppointments,
      formatter: (v: number) => String(v),
      icon: CalendarCheck,
      accent: 'text-white',
      tab: 'appointments' as CrmTab,
    },
    {
      label: "Today's Appointments",
      rawValue: metrics.todaysAppts,
      formatter: (v: number) => String(v),
      icon: CalendarCheck,
      accent: 'text-[#119447]',
      tab: 'calendar' as CrmTab,
    },
    {
      label: 'Pending Bookings',
      rawValue: metrics.pendingBookings,
      formatter: (v: number) => String(v),
      icon: CalendarCheck,
      accent: 'text-[#F5BD12]',
      tab: 'appointments' as CrmTab,
    },
    {
      label: 'Completed Services',
      rawValue: metrics.completedServices,
      formatter: (v: number) => String(v),
      icon: CheckCircle2,
      accent: 'text-[#119447]',
      tab: 'appointments' as CrmTab,
    },
    {
      label: 'Monthly Revenue',
      rawValue: metrics.monthlyRevenue,
      formatter: (v: number) => formatCurrency(v, settings.currencySymbol),
      icon: IndianRupee,
      accent: 'text-[#119447]',
      tab: 'invoices' as CrmTab,
    },
    {
      label: 'Outstanding Payments',
      rawValue: metrics.outstandingPayments,
      formatter: (v: number) => formatCurrency(v, settings.currencySymbol),
      icon: Wallet,
      accent: 'text-[#F5BD12]',
      tab: 'payments' as CrmTab,
    },
    {
      label: 'Lead Conversion Rate',
      rawValue: metrics.conversionRate,
      formatter: (v: number) => `${v}%`,
      icon: TrendingUp,
      accent: 'text-white',
      tab: 'reports' as CrmTab,
    },
  ];

  const maxSvcCount = Math.max(...serviceBreakdown.map((s) => s[1]), 1);
  const maxPipeCount = Math.max(...pipelineBreakdown.map((p) => p.count), 1);

  const isInitialLoading =
    loading &&
    customers.length === 0 &&
    leads.length === 0 &&
    appointments.length === 0 &&
    invoices.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Studio Operations Overview
          </h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Live Firestore metrics across customers, pipeline leads, bays, and invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('data')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-white/15 text-xs font-medium text-white hover:border-[#F5BD12] hover:text-[#F5BD12] transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            CRM Data Page
          </button>
          {!hasDemoRecords ? (
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-[#F5BD12]/40 text-xs font-medium text-[#F5BD12] hover:bg-[#F5BD12]/10 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Database className="w-3.5 h-3.5" />
              )}
              Load Demo CRM Data
            </button>
          ) : (
            <button
              type="button"
              disabled={seeding}
              onClick={handleClearDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-red-500/40 text-xs font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              Clear Demo Data
            </button>
          )}
        </div>
      </div>

      {/* Empty Workspace Onboarding Banner */}
      {!isInitialLoading &&
        customers.length === 0 &&
        leads.length === 0 &&
        appointments.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-5 rounded-xl bg-[#151515] border border-[#F5BD12]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-white">
                Your CarsPaa Studio CRM is connected
              </h2>
              <p className="text-xs text-[#A5A5A5]">
                Your database currently has 0 customer, lead, and booking records. Load labeled sample
                data to explore all CRM workflows, or add your first client directly.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadDemo}
              className="btn-gold-glow shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] disabled:opacity-60 cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Database className="w-3.5 h-3.5" />
              )}
              Load Sample CRM Data
            </button>
          </motion.div>
        )}

      {/* KPI Grid with Loading Skeletons & Animated Counters */}
      {isInitialLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#151515] border border-white/10 rounded-xl p-5 space-y-3"
            >
              <div className="h-3 w-28 rounded skeleton-shimmer" />
              <div className="h-7 w-20 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {kpiCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.label}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.03, 0.24),
                  ease: [0.16, 1, 0.3, 1],
                }}
                onClick={() => onNavigateTab(card.tab)}
                className="group luxury-card-shadow text-left bg-[#151515] border border-white/10 rounded-xl p-5 hover:border-[#F5BD12]/45 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#A5A5A5] font-medium group-hover:text-white transition-colors">
                    {card.label}
                  </span>
                  <Icon className="w-4 h-4 text-[#A5A5A5] group-hover:text-[#F5BD12] transition-colors" />
                </div>
                <p
                  className={`font-mono text-2xl font-semibold mt-2 tabular-nums ${card.accent}`}
                >
                  <AnimatedMetricNumber value={card.rawValue} formatter={card.formatter} />
                </p>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Service Demand Breakdown
            </h2>
            <span className="text-xs text-[#A5A5A5] font-mono tabular-nums">
              {appointments.length} bookings
            </span>
          </div>

          {isInitialLoading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="h-3 w-40 rounded skeleton-shimmer" />
                  <div className="h-2 w-full rounded-full skeleton-shimmer" />
                </div>
              ))}
            </div>
          ) : serviceBreakdown.length === 0 ? (
            <p className="text-sm text-[#A5A5A5] py-8 text-center">
              No appointment data yet. Submit a booking or load Demo CRM Data to preview charts.
            </p>
          ) : (
            <div className="space-y-3">
              {serviceBreakdown.map(([svcName, count], idx) => (
                <div key={svcName} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D4D4D4] truncate">{svcName}</span>
                    <span className="font-mono text-white tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#080808] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: 0.65,
                        delay: idx * 0.05,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="h-full rounded-full bg-[#119447] origin-left"
                      style={{ width: `${Math.round((count / maxSvcCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Sales Pipeline Funnel
            </h2>
            <span className="text-xs text-[#A5A5A5] font-mono tabular-nums">
              {leads.length} leads
            </span>
          </div>

          {isInitialLoading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="h-3 w-36 rounded skeleton-shimmer" />
                  <div className="h-2 w-full rounded-full skeleton-shimmer" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {pipelineBreakdown.map((row, idx) => (
                <div key={row.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D4D4D4]">{row.stage}</span>
                    <span className="font-mono text-[#F5BD12] tabular-nums">{row.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#080808] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: 0.65,
                        delay: idx * 0.05,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="h-full rounded-full bg-[#F5BD12] origin-left"
                      style={{ width: `${Math.round((row.count / maxPipeCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activities */}
      <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-white">
          Recent Studio Activity
        </h2>
        {activities.length === 0 ? (
          <p className="text-sm text-[#A5A5A5]">
            CRM updates, conversions, and invoice actions will appear here.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {activities.slice(0, 8).map((act, idx) => (
              <motion.div
                key={act.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.03, 0.2) }}
                className="py-3 px-2 -mx-2 rounded-lg hover:bg-white/[0.03] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-medium text-white">{act.actorName}</span>
                  <span className="text-[#A5A5A5]"> · {act.action} · </span>
                  <span className="text-[#D4D4D4]">{act.summary}</span>
                </div>
                <span className="text-xs text-[#A5A5A5] font-mono shrink-0">
                  {act.entityType}
                </span>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
