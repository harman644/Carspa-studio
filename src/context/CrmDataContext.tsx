import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_ADMIN_CONFIG } from '../data/defaults';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  ActivityLog,
  AdminConfig,
  Appointment,
  CrmNotification,
  Customer,
  InventoryItem,
  Invoice,
  Lead,
  Quotation,
  StaffMember,
} from '../types/crm';
import { useStudio } from './StudioContext';

interface CrmDataContextValue {
  loading: boolean;
  customers: Customer[];
  leads: Lead[];
  appointments: Appointment[];
  quotations: Quotation[];
  invoices: Invoice[];
  staffList: StaffMember[];
  inventory: InventoryItem[];
  notifications: CrmNotification[];
  computedReminders: CrmNotification[];
  activities: ActivityLog[];
  adminConfig: AdminConfig;
  refreshAll: () => Promise<void>;
  logActivity: (action: string, entityType: string, summary: string, entityId?: string) => Promise<void>;
  saveAdminConfig: (config: AdminConfig) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  createNotification: (payload: Omit<CrmNotification, 'id' | 'createdAt'>) => Promise<void>;
  deleteRecord: (col: string, id: string) => Promise<void>;
}

const CrmDataContext = createContext<CrmDataContextValue | null>(null);

export function CrmDataProvider({ children }: { children: React.ReactNode }) {
  const { authReady, isStaff, staffProfile, staffRole } = useStudio();

  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [notifications, setNotifications] = useState<CrmNotification[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [adminConfig, setAdminConfig] = useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);

  const isSalesOrAbove =
    staffRole === 'Super Admin' ||
    staffRole === 'Manager' ||
    staffRole === 'Sales Executive';
  const isManagerOrAdmin = staffRole === 'Super Admin' || staffRole === 'Manager';

  const refreshAll = useCallback(async () => {
    if (!authReady || !isStaff) return;
    setLoading(true);
    try {
      const fetchList = async <T,>(colName: string, maxRows = 100): Promise<T[]> => {
        try {
          const snap = await getDocs(
            query(collection(db, colName), orderBy('createdAt', 'desc'), limit(maxRows))
          );
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
        } catch {
          const snap = await getDocs(query(collection(db, colName), limit(maxRows)));
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
        }
      };

      const [custData, apptData, staffData, invData, notifData, actData] = await Promise.all([
        fetchList<Customer>('customers', 150),
        fetchList<Appointment>('appointments', 150),
        fetchList<StaffMember>('staff', 50),
        fetchList<InventoryItem>('inventory', 100),
        fetchList<CrmNotification>('notifications', 60),
        fetchList<ActivityLog>('activities', 40),
      ]);

      setCustomers(custData);
      setAppointments(apptData);
      setStaffList(staffData);
      setInventory(invData);
      setNotifications(notifData);
      setActivities(actData);

      if (isSalesOrAbove) {
        const [leadData, quoteData, invoiceData] = await Promise.all([
          fetchList<Lead>('leads', 150),
          fetchList<Quotation>('quotations', 100),
          fetchList<Invoice>('invoices', 100),
        ]);
        setLeads(leadData);
        setQuotations(quoteData);
        setInvoices(invoiceData);
      }

      if (isManagerOrAdmin) {
        try {
          const cfgSnap = await getDoc(doc(db, 'adminSettings', 'config'));
          if (cfgSnap.exists()) {
            setAdminConfig({ ...DEFAULT_ADMIN_CONFIG, ...(cfgSnap.data() as AdminConfig) });
          }
        } catch (err) {
          console.warn('Admin config fetch note:', err);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'crm_collections');
    } finally {
      setLoading(false);
    }
  }, [authReady, isStaff, isSalesOrAbove, isManagerOrAdmin]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const logActivity = useCallback(
    async (action: string, entityType: string, summary: string, entityId?: string) => {
      if (!isStaff) return;
      try {
        await addDoc(collection(db, 'activities'), {
          actorName: staffProfile?.name || 'Staff Member',
          action: action.slice(0, 60),
          entityType: entityType.slice(0, 40),
          ...(entityId ? { entityId } : {}),
          summary: summary.slice(0, 240),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Activity log note:', err);
      }
    },
    [isStaff, staffProfile?.name]
  );

  const saveAdminConfig = useCallback(async (config: AdminConfig) => {
    try {
      await setDoc(doc(db, 'adminSettings', 'config'), {
        ...config,
        updatedAt: serverTimestamp(),
      });
      setAdminConfig(config);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'adminSettings/config');
    }
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  }, []);

  const createNotification = useCallback(
    async (payload: Omit<CrmNotification, 'id' | 'createdAt'>) => {
      try {
        const ref = await addDoc(collection(db, 'notifications'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setNotifications((prev) => [
          { id: ref.id, ...payload, createdAt: new Date().toISOString() },
          ...prev,
        ]);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'notifications');
      }
    },
    []
  );

  const deleteRecord = useCallback(
    async (col: string, id: string) => {
      try {
        if (col === 'appointments') {
          const appt = appointments.find((a) => a.id === id);
          const batch = writeBatch(db);
          batch.delete(doc(db, 'appointments', id));
          if (appt) {
            const slotKey = `${appt.appointmentDate}_${appt.timeSlot.replace(/[^a-zA-Z0-9]/g, '')}`;
            batch.delete(doc(db, 'availability', slotKey));
          }
          await batch.commit();
        } else {
          await deleteDoc(doc(db, col, id));
        }
        await refreshAll();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `${col}/${id}`);
      }
    },
    [appointments, refreshAll]
  );

  // Automated Reminders derived live from CRM records
  const computedReminders = useMemo<CrmNotification[]>(() => {
    const items: CrmNotification[] = [];
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    for (const appt of appointments) {
      if (
        (appt.appointmentDate === todayIso || appt.appointmentDate === tomorrowIso) &&
        ['New', 'Confirmed', 'Pending'].includes(appt.status)
      ) {
        items.push({
          id: `auto-appt-${appt.id}`,
          type: 'Appointment',
          title: `Upcoming Appointment: ${appt.customerName}`,
          message: `${appt.serviceName} for ${appt.vehicleBrand} ${appt.vehicleModel} on ${appt.appointmentDate} at ${appt.timeSlot}.`,
          relatedId: appt.id,
          dueDate: appt.appointmentDate,
          read: false,
          priority: appt.appointmentDate === todayIso ? 'High' : 'Medium',
        });
      }
      if (appt.status === 'Completed') {
        items.push({
          id: `auto-comp-${appt.id}`,
          type: 'Completion',
          title: `Service Completed: ${appt.customerName}`,
          message: `${appt.serviceName} finished for ${appt.vehicleBrand} ${appt.vehicleModel}. Send pickup & care notice.`,
          relatedId: appt.id,
          dueDate: appt.appointmentDate,
          read: false,
          priority: 'Low',
        });
      }
    }

    for (const lead of leads) {
      if (
        lead.followUpDate &&
        lead.followUpDate <= tomorrowIso &&
        !['Converted', 'Lost'].includes(lead.stage)
      ) {
        items.push({
          id: `auto-lead-${lead.id}`,
          type: 'Follow-up',
          title: `Lead Follow-up Due: ${lead.name}`,
          message: `${lead.stage} · ${lead.serviceInterest || 'Detailing'} (${lead.source}).`,
          relatedId: lead.id,
          dueDate: lead.followUpDate,
          read: false,
          priority: 'High',
        });
      }
    }

    for (const q of quotations) {
      if (q.status === 'Sent') {
        items.push({
          id: `auto-quote-${q.id}`,
          type: 'Quotation',
          title: `Pending Quotation ${q.quoteNumber}`,
          message: `Awaiting confirmation from ${q.customerName} (${q.vehicleInfo}).`,
          relatedId: q.id,
          dueDate: q.validUntil,
          read: false,
          priority: 'Medium',
        });
      }
    }

    for (const inv of invoices) {
      if (inv.paymentStatus !== 'Paid') {
        items.push({
          id: `auto-inv-${inv.id}`,
          type: 'Payment',
          title: `Payment Reminder: ${inv.invoiceNumber}`,
          message: `${inv.customerName} has ${inv.paymentStatus} balance due.`,
          relatedId: inv.id,
          dueDate: inv.dueDate,
          read: false,
          priority: inv.paymentStatus === 'Overdue' ? 'High' : 'Medium',
        });
      }
    }

    for (const item of inventory) {
      if (item.quantity <= item.minStockLevel) {
        items.push({
          id: `auto-stock-${item.id}`,
          type: 'Inventory',
          title: `Low Stock Alert: ${item.name}`,
          message: `Only ${item.quantity} ${item.unit} remaining (threshold: ${item.minStockLevel}).`,
          relatedId: item.id,
          read: false,
          priority: 'High',
        });
      }
    }

    const monthDay = todayIso.slice(5, 10);
    for (const cust of customers) {
      if (cust.birthday && cust.birthday.slice(5, 10) === monthDay) {
        items.push({
          id: `auto-bday-${cust.id}`,
          type: 'Birthday',
          title: `Customer Birthday: ${cust.fullName}`,
          message: `Send birthday detailing voucher to ${cust.fullName}.`,
          relatedId: cust.id,
          dueDate: todayIso,
          read: false,
          priority: 'Low',
        });
      }
    }

    return [...notifications, ...items];
  }, [appointments, customers, inventory, invoices, leads, notifications, quotations]);

  return (
    <CrmDataContext.Provider
      value={{
        loading,
        customers,
        leads,
        appointments,
        quotations,
        invoices,
        staffList,
        inventory,
        notifications,
        computedReminders,
        activities,
        adminConfig,
        refreshAll,
        logActivity,
        saveAdminConfig,
        markNotificationRead,
        createNotification,
        deleteRecord,
      }}
    >
      {children}
    </CrmDataContext.Provider>
  );
}

export function useCrmData(): CrmDataContextValue {
  const ctx = useContext(CrmDataContext);
  if (!ctx) {
    throw new Error('useCrmData must be used inside CrmDataProvider');
  }
  return ctx;
}
