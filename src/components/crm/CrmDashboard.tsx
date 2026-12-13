import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Calendar,
  CalendarCheck,
  CreditCard,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CrmDataProvider, useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import { Appointment, CrmTab, Invoice } from '../../types/crm';
import { CarsPaaLogo } from '../common/CarsPaaLogo';
import { AdminAuthGate } from './AdminAuthGate';
import { AppointmentsModule, CalendarModule } from './AppointmentsAndCalendar';
import { InvoicesModule, PaymentsModule, QuotationsModule } from './BillingModules';
import { CustomersModule } from './CustomersModule';
import { CrmDataHubModule } from './CrmDataHubModule';
import { LeadsModule } from './LeadsModule';
import {
  InventoryModule,
  NotificationsModule,
  ReportsModule,
  ServicesManagerModule,
  SettingsModule,
  StaffModule,
} from './OperationsModules';
import { OverviewModule } from './OverviewModule';

interface NavConfig {
  id: CrmTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  minRole: 'tech' | 'sales' | 'manager';
}

const CRM_NAV_ITEMS: NavConfig[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, minRole: 'tech' },
  { id: 'data', label: 'CRM Data', icon: Database, minRole: 'tech' },
  { id: 'customers', label: 'Customers', icon: Users, minRole: 'tech' },
  { id: 'leads', label: 'Leads Pipeline', icon: UserPlus, minRole: 'sales' },
  { id: 'appointments', label: 'Appointments', icon: CalendarCheck, minRole: 'tech' },
  { id: 'calendar', label: 'Bay Calendar', icon: Calendar, minRole: 'tech' },
  { id: 'services', label: 'Services & Gallery', icon: Layers, minRole: 'tech' },
  { id: 'quotations', label: 'Quotations', icon: FileSpreadsheet, minRole: 'sales' },
  { id: 'invoices', label: 'Invoices', icon: FileText, minRole: 'sales' },
  { id: 'payments', label: 'Payments', icon: CreditCard, minRole: 'sales' },
  { id: 'staff', label: 'Staff & Roles', icon: ShieldCheck, minRole: 'tech' },
  { id: 'inventory', label: 'Inventory', icon: Package, minRole: 'tech' },
  { id: 'reports', label: 'Reports', icon: BarChart3, minRole: 'sales' },
  { id: 'notifications', label: 'Notifications', icon: Bell, minRole: 'tech' },
  { id: 'settings', label: 'Studio Settings', icon: SettingsIcon, minRole: 'manager' },
];

const CrmShell: React.FC = () => {
  const { currentPath, navigate, staffProfile, staffRole, signOutUser, settings } = useStudio();
  const { customers, leads, appointments, invoices, computedReminders, loading } = useCrmData();

  const initialTab = useMemo<CrmTab>(() => {
    const parts = currentPath.replace(/^\/admin\/?/, '').split('/');
    const candidate = parts[0] as CrmTab;
    return CRM_NAV_ITEMS.some((i) => i.id === candidate) ? candidate : 'overview';
  }, [currentPath]);

  const [activeTab, setActiveTab] = useState<CrmTab>(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [globalSearch, setGlobalSearch] = useState('');
  const [draftInvoice, setDraftInvoice] = useState<Partial<Invoice> | null>(null);

  const visibleNav = useMemo(() => {
    const rank =
      staffRole === 'Super Admin' || staffRole === 'Manager'
        ? 3
        : staffRole === 'Sales Executive'
          ? 2
          : 1;
    return CRM_NAV_ITEMS.filter((item) => {
      if (item.minRole === 'manager') return rank >= 3;
      if (item.minRole === 'sales') return rank >= 2;
      return true;
    });
  }, [staffRole]);

  const switchTab = (tab: CrmTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
    navigate(tab === 'overview' ? '/admin' : `/admin/${tab}`);
  };

  const unreadAlertsCount = computedReminders.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; meta: string; tab: CrmTab }[] = [];

    for (const c of customers) {
      if (
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.vehicleModel.toLowerCase().includes(q)
      ) {
        results.push({
          label: c.fullName,
          meta: `Customer · ${c.vehicleBrand} ${c.vehicleModel}`,
          tab: 'customers',
        });
      }
    }
    for (const a of appointments) {
      if (
        a.bookingCode.toLowerCase().includes(q) ||
        a.customerName.toLowerCase().includes(q)
      ) {
        results.push({
          label: `${a.bookingCode} · ${a.customerName}`,
          meta: `Appointment · ${a.appointmentDate}`,
          tab: 'appointments',
        });
      }
    }
    for (const l of leads) {
      if (l.name.toLowerCase().includes(q) || l.phone.toLowerCase().includes(q)) {
        results.push({
          label: l.name,
          meta: `Lead · ${l.stage}`,
          tab: 'leads',
        });
      }
    }
    for (const i of invoices) {
      if (i.invoiceNumber.toLowerCase().includes(q) || i.customerName.toLowerCase().includes(q)) {
        results.push({
          label: `${i.invoiceNumber} · ${i.customerName}`,
          meta: `Invoice · ${i.paymentStatus}`,
          tab: 'invoices',
        });
      }
    }
    return results.slice(0, 7);
  }, [appointments, customers, globalSearch, invoices, leads]);

  const handleCreateInvoiceFromAppt = (appt: Appointment) => {
    setDraftInvoice({
      invoiceNumber: `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      appointmentId: appt.id,
      customerId: appt.customerId,
      customerName: appt.customerName,
      customerPhone: appt.customerPhone,
      customerEmail: appt.customerEmail || '',
      customerAddress: appt.customerAddress || '',
      vehicleInfo: `${appt.vehicleBrand} ${appt.vehicleModel}`,
      items: [
        {
          description: appt.packageName
            ? `${appt.serviceName} — ${appt.packageName}`
            : appt.serviceName,
          quantity: 1,
          unitPrice: appt.estimatedAmount || 0,
          total: appt.estimatedAmount || 0,
        },
      ],
      discount: 0,
      taxRate: settings.taxRate,
      amountPaid: 0,
      payments: [],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      notes: `Generated from booking ${appt.bookingCode}.`,
    });
    switchTab('invoices');
  };

  return (
    <div className="min-h-screen bg-[#080808] text-white flex">
      {/* Desktop Collapsible Left Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 78 : 260 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="no-print hidden lg:flex sticky top-0 left-0 z-40 h-screen shrink-0 bg-[#111111] border-r border-white/10 flex-col overflow-hidden"
      >
        <div
          className={`h-20 border-b border-white/10 flex items-center ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => switchTab('overview')}
            className="text-left cursor-pointer shrink-0"
            title="CarsPaa Studio Overview"
          >
            <CarsPaaLogo size="sm" showWordmark={!sidebarCollapsed} />
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse Sidebar"
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-[#A5A5A5] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand Sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center py-2 mb-2 rounded-lg border border-white/10 text-[#A5A5A5] hover:text-[#F5BD12] hover:border-[#F5BD12]/40 transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => switchTab(item.id)}
                className={`relative w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                } gap-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#080808] font-semibold' : 'text-[#A5A5A5] hover:text-white hover:bg-white/5'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="crm-nav-pill"
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-lg bg-[#F5BD12]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.id === 'notifications' && unreadAlertsCount > 0 && (
                  <span
                    className={`relative z-10 font-mono text-[11px] px-1.5 py-0.5 rounded ${
                      active ? 'bg-[#080808] text-[#F5BD12]' : 'bg-[#119447] text-white'
                    }`}
                  >
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/10 space-y-3">
          {!sidebarCollapsed && (
            <div className="text-xs px-1">
              <p className="font-semibold text-white truncate">{staffProfile?.name}</p>
              <p className="text-[#F5BD12] text-[11px]">{staffRole}</p>
            </div>
          )}
          <div className={`flex items-center gap-2 ${sidebarCollapsed ? 'flex-col' : ''}`}>
            <button
              type="button"
              onClick={() => navigate('/')}
              title="Public Website"
              className={`${
                sidebarCollapsed ? 'w-full justify-center px-2' : 'flex-1 justify-center'
              } inline-flex items-center gap-1.5 py-2 rounded-lg border border-white/15 text-xs text-[#D4D4D4] hover:text-white hover:bg-white/5 transition-colors cursor-pointer`}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span>Website</span>}
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className={`${
                sidebarCollapsed ? 'w-full' : ''
              } inline-flex items-center justify-center p-2 rounded-lg border border-white/15 text-[#A5A5A5] hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer`}
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs lg:hidden no-print"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="no-print fixed top-0 left-0 z-50 h-screen w-[265px] bg-[#111111] border-r border-white/10 flex flex-col lg:hidden shadow-2xl"
            >
              <div className="h-20 px-5 border-b border-white/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => switchTab('overview')}
                  className="text-left cursor-pointer"
                >
                  <CarsPaaLogo size="sm" showWordmark />
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-[#A5A5A5] hover:text-white hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchTab(item.id)}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F5BD12] text-[#080808] font-semibold'
                          : 'text-[#A5A5A5] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        {item.label}
                      </span>
                      {item.id === 'notifications' && unreadAlertsCount > 0 && (
                        <span
                          className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                            active ? 'bg-[#080808] text-[#F5BD12]' : 'bg-[#119447] text-white'
                          }`}
                        >
                          {unreadAlertsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-white/10 space-y-3">
                <div className="text-xs">
                  <p className="font-semibold text-white truncate">{staffProfile?.name}</p>
                  <p className="text-[#F5BD12] text-[11px]">{staffRole}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-white/15 text-xs text-[#D4D4D4] hover:text-white hover:bg-white/5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Website
                  </button>
                  <button
                    type="button"
                    onClick={signOutUser}
                    className="inline-flex items-center justify-center p-2 rounded-lg border border-white/15 text-[#A5A5A5] hover:text-red-400 hover:border-red-500/40 cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="no-print sticky top-0 z-30 h-20 bg-[#080808]/95 backdrop-blur-md border-b border-white/10 px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-lg relative">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-white/15 text-white hover:bg-white/5 transition-colors cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#A5A5A5] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search customers, booking codes, leads, invoices..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#151515] border border-white/10 text-xs text-white placeholder:text-[#A5A5A5] focus:border-[#F5BD12] transition-colors focus:outline-none"
              />
              <AnimatePresence>
                {searchResults.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute left-0 right-0 top-full mt-1.5 bg-[#151515] border border-white/15 rounded-xl overflow-hidden shadow-2xl z-50"
                  >
                    {searchResults.map((res, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setGlobalSearch('');
                          switchTab(res.tab);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-white/5 border-b border-white/5 last:border-b-0 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-medium text-white truncate">
                          {res.label}
                        </span>
                        <span className="text-[11px] text-[#A5A5A5] shrink-0">{res.meta}</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {loading && (
              <span className="text-[11px] text-[#A5A5A5] hidden sm:inline">Syncing...</span>
            )}
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => switchTab('notifications')}
              className="relative p-2.5 rounded-lg bg-[#151515] border border-white/10 text-[#D4D4D4] hover:text-white hover:border-[#F5BD12]/40 transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              <AnimatePresence>
                {unreadAlertsCount > 0 && (
                  <motion.span
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#119447] text-white font-mono text-[10px] font-bold flex items-center justify-center"
                  >
                    {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </header>

        {/* Active Module with Smooth Tab Transition */}
        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && <OverviewModule onNavigateTab={switchTab} />}
              {activeTab === 'data' && <CrmDataHubModule onNavigateTab={switchTab} />}
              {activeTab === 'customers' && <CustomersModule />}
              {activeTab === 'leads' && <LeadsModule />}
              {activeTab === 'appointments' && (
                <AppointmentsModule onCreateInvoiceFromAppt={handleCreateInvoiceFromAppt} />
              )}
              {activeTab === 'calendar' && <CalendarModule />}
              {activeTab === 'services' && <ServicesManagerModule />}
              {activeTab === 'quotations' && (
                <QuotationsModule onConvertedToInvoice={() => switchTab('invoices')} />
              )}
              {activeTab === 'invoices' && (
                <InvoicesModule
                  draftFromAppointment={draftInvoice}
                  onClearDraft={() => setDraftInvoice(null)}
                />
              )}
              {activeTab === 'payments' && <PaymentsModule />}
              {activeTab === 'staff' && <StaffModule />}
              {activeTab === 'inventory' && <InventoryModule />}
              {activeTab === 'reports' && <ReportsModule />}
              {activeTab === 'notifications' && <NotificationsModule />}
              {activeTab === 'settings' && <SettingsModule />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

export const CrmDashboard: React.FC = () => {
  return (
    <AdminAuthGate>
      <CrmDataProvider>
        <CrmShell />
      </CrmDataProvider>
    </AdminAuthGate>
  );
};
