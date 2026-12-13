import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowRightCircle,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import { exportToCsv } from '../../lib/csv';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { buildWhatsAppUrl, formatCurrency } from '../../lib/whatsapp';
import {
  Invoice,
  LineItem,
  PaymentRecord,
  PaymentStatus,
  Quotation,
  QuotationStatus,
} from '../../types/crm';

export const QuotationsModule: React.FC<{
  onConvertedToInvoice?: () => void;
}> = ({ onConvertedToInvoice }) => {
  const { settings, services, staffRole } = useStudio();
  const { quotations, customers, refreshAll, logActivity, deleteRecord } = useCrmData();

  const [editing, setEditing] = useState<Partial<Quotation> | null>(null);
  const [saving, setSaving] = useState(false);

  const canDelete = staffRole === 'Super Admin' || staffRole === 'Manager';

  const calcTotals = (items: LineItem[], discount: number, taxRate: number) => {
    const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount = Number(((taxable * taxRate) / 100).toFixed(2));
    const total = Number((taxable + taxAmount).toFixed(2));
    return { subtotal, taxAmount, total };
  };

  const handleOpenNew = () => {
    setEditing({
      quoteNumber: `QT-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      customerName: '',
      customerPhone: '',
      vehicleInfo: '',
      items: [
        {
          description: services[0]?.name || 'Ceramic Coating',
          quantity: 1,
          unitPrice: 0,
          total: 0,
        },
      ],
      discount: 0,
      taxRate: settings.taxRate,
      status: 'Draft',
      validUntil: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      notes: '',
    });
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const cleanItems = (editing.items || []).map((it) => ({
        description: it.description.slice(0, 120),
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
        total: Number(((Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)).toFixed(2)),
      }));
      const discount = Number(editing.discount) || 0;
      const taxRate = Number(editing.taxRate) ?? settings.taxRate;
      const { subtotal, taxAmount, total } = calcTotals(cleanItems, discount, taxRate);

      const payload = {
        quoteNumber: editing.quoteNumber || `QT-${Date.now().toString().slice(-5)}`,
        ...(editing.customerId ? { customerId: editing.customerId } : {}),
        customerName: (editing.customerName || '').trim().slice(0, 120),
        customerPhone: (editing.customerPhone || '').trim().slice(0, 40),
        vehicleInfo: (editing.vehicleInfo || '').trim().slice(0, 140),
        items: cleanItems.slice(0, 15),
        subtotal,
        discount,
        taxRate,
        taxAmount,
        total,
        status: (editing.status || 'Draft') as QuotationStatus,
        validUntil: editing.validUntil || '',
        notes: (editing.notes || '').trim().slice(0, 1000),
      };

      if (editing.id) {
        await updateDoc(doc(db, 'quotations', editing.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        await logActivity('Updated Quotation', 'Quotation', payload.quoteNumber, editing.id);
      } else {
        const ref = await addDoc(collection(db, 'quotations'), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Created Quotation', 'Quotation', payload.quoteNumber, ref.id);
      }

      setEditing(null);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'quotations');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertToInvoice = async (q: Quotation) => {
    setSaving(true);
    try {
      const invNum = `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
      const invRef = await addDoc(collection(db, 'invoices'), {
        invoiceNumber: invNum,
        quotationId: q.id,
        ...(q.customerId ? { customerId: q.customerId } : {}),
        customerName: q.customerName,
        customerPhone: q.customerPhone || '',
        vehicleInfo: q.vehicleInfo,
        items: q.items,
        subtotal: q.subtotal,
        discount: q.discount,
        taxRate: q.taxRate,
        taxAmount: q.taxAmount,
        total: q.total,
        amountPaid: 0,
        balanceDue: q.total,
        paymentStatus: 'Unpaid',
        payments: [],
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        notes: q.notes || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'quotations', q.id), {
        status: 'Converted',
        updatedAt: serverTimestamp(),
      });

      await logActivity('Converted Quote to Invoice', 'Invoice', `${q.quoteNumber} -> ${invNum}`, invRef.id);
      await refreshAll();
      onConvertedToInvoice?.();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'invoices');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Quotations</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Build multi-service estimates with taxes & discounts and convert directly to invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenNew}
          className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Quotation
        </button>
      </div>

      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">Quote #</th>
                <th className="py-3.5 px-4 font-medium">Client & Vehicle</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Total</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {quotations.map((q) => (
                <tr key={q.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                  <td className="py-3 px-4 font-mono text-xs text-[#F5BD12] tabular-nums">
                    {q.quoteNumber}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-white">{q.customerName}</p>
                    <p className="text-xs text-[#A5A5A5]">{q.vehicleInfo}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-white">{q.status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#119447]">
                    {formatCurrency(q.total, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    <a
                      href={buildWhatsAppUrl(
                        q.customerPhone || '',
                        `Hello ${q.customerName}, following up on your CarsPaa Studio quotation ${q.quoteNumber} (${formatCurrency(q.total, settings.currencySymbol)}) for ${q.vehicleInfo}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#119447] hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Follow-up
                    </a>
                    {q.status !== 'Converted' && (
                      <button
                        type="button"
                        onClick={() => handleConvertToInvoice(q)}
                        className="inline-flex items-center gap-1 text-xs text-[#F5BD12] hover:underline cursor-pointer"
                      >
                        <ArrowRightCircle className="w-3.5 h-3.5" />
                        Invoice
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(q)}
                      className="text-xs text-white hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteRecord('quotations', q.id)}
                        className="text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {quotations.length === 0 && (
            <div className="p-10 text-center text-sm text-[#A5A5A5]">
              No quotations created yet.
            </div>
          )}
        </div>
      </div>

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
              onSubmit={handleSaveQuote}
              className="max-w-3xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                Quotation {editing.quoteNumber}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Select Existing Customer</label>
                <select
                  value={editing.customerId || ''}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    if (c) {
                      setEditing({
                        ...editing,
                        customerId: c.id,
                        customerName: c.fullName,
                        customerPhone: c.phone,
                        vehicleInfo: `${c.vehicleBrand} ${c.vehicleModel}`,
                      });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  <option value="">Manual entry</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} — {c.vehicleBrand} {c.vehicleModel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Customer Name *</label>
                <input
                  required
                  value={editing.customerName || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, customerName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Phone</label>
                <input
                  value={editing.customerPhone || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, customerPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Info *</label>
                <input
                  required
                  value={editing.vehicleInfo || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, vehicleInfo: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Status</label>
                <select
                  value={editing.status || 'Draft'}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as QuotationStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  {(['Draft', 'Sent', 'Accepted', 'Expired', 'Converted'] as const).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Valid Until</label>
                <input
                  type="date"
                  value={editing.validUntil || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, validUntil: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Services & Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      items: [
                        ...(editing.items || []),
                        { description: '', quantity: 1, unitPrice: 0, total: 0 },
                      ],
                    })
                  }
                  className="text-xs text-[#F5BD12] hover:underline cursor-pointer"
                >
                  + Add Line Item
                </button>
              </div>

              {(editing.items || []).map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    required
                    placeholder="Service description"
                    value={item.description}
                    onChange={(e) => {
                      const next = [...(editing.items || [])];
                      next[idx] = { ...item, description: e.target.value };
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-6 px-2.5 py-2 rounded bg-[#080808] border border-white/15 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...(editing.items || [])];
                      next[idx] = { ...item, quantity: Number(e.target.value) };
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-2 px-2.5 py-2 rounded bg-[#080808] border border-white/15 text-xs text-white font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Price"
                    value={item.unitPrice}
                    onChange={(e) => {
                      const next = [...(editing.items || [])];
                      next[idx] = { ...item, unitPrice: Number(e.target.value) };
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-3 px-2.5 py-2 rounded bg-[#080808] border border-white/15 text-xs text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (editing.items || []).filter((_, i) => i !== idx);
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-1 text-red-400 text-xs cursor-pointer"
                  >
                    <X className="w-4 h-4 mx-auto" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">
                  Discount ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.discount || 0}
                  onChange={(e) =>
                    setEditing({ ...editing, discount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={editing.taxRate ?? settings.taxRate}
                  onChange={(e) =>
                    setEditing({ ...editing, taxRate: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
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
                {saving ? 'Saving...' : 'Save Quotation'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const InvoicesModule: React.FC<{
  draftFromAppointment?: Partial<Invoice> | null;
  onClearDraft?: () => void;
}> = ({ draftFromAppointment, onClearDraft }) => {
  const { settings, services, staffRole } = useStudio();
  const { invoices, customers, refreshAll, logActivity, deleteRecord } = useCrmData();

  const [editing, setEditing] = useState<Partial<Invoice> | null>(
    () => draftFromAppointment || null
  );
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('Card');
  const [payRef, setPayRef] = useState('');
  const [printInvoice, setPrintInvoice] = useState<Invoice | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [saving, setSaving] = useState(false);

  const canDelete = staffRole === 'Super Admin' || staffRole === 'Manager';

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return invoices;
    return invoices.filter((i) => i.paymentStatus === statusFilter);
  }, [invoices, statusFilter]);

  const handleOpenNew = () => {
    setEditing({
      invoiceNumber: `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      customerAddress: '',
      vehicleInfo: '',
      items: [
        {
          description: services[0]?.name || 'Ceramic Coating',
          quantity: 1,
          unitPrice: 0,
          total: 0,
        },
      ],
      discount: 0,
      taxRate: settings.taxRate,
      amountPaid: 0,
      payments: [],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      notes: '',
    });
  };

  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const cleanItems = (editing.items || []).map((it) => ({
        description: it.description.slice(0, 120),
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
        total: Number(((Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)).toFixed(2)),
      }));
      const subtotal = cleanItems.reduce((s, it) => s + it.total, 0);
      const discount = Number(editing.discount) || 0;
      const taxRate = Number(editing.taxRate) ?? settings.taxRate;
      const taxable = Math.max(0, subtotal - discount);
      const taxAmount = Number(((taxable * taxRate) / 100).toFixed(2));
      const total = Number((taxable + taxAmount).toFixed(2));
      const amountPaid = Number(editing.amountPaid) || 0;
      const balanceDue = Math.max(0, Number((total - amountPaid).toFixed(2)));
      const paymentStatus: PaymentStatus =
        balanceDue <= 0 && total > 0
          ? 'Paid'
          : amountPaid > 0
            ? 'Partially Paid'
            : 'Unpaid';

      const payload = {
        invoiceNumber: editing.invoiceNumber || `INV-${Date.now().toString().slice(-5)}`,
        ...(editing.quotationId ? { quotationId: editing.quotationId } : {}),
        ...(editing.appointmentId ? { appointmentId: editing.appointmentId } : {}),
        ...(editing.customerId ? { customerId: editing.customerId } : {}),
        customerName: (editing.customerName || '').trim().slice(0, 120),
        customerPhone: (editing.customerPhone || '').trim().slice(0, 40),
        customerEmail: (editing.customerEmail || '').trim().slice(0, 120),
        customerAddress: (editing.customerAddress || '').trim().slice(0, 240),
        vehicleInfo: (editing.vehicleInfo || '').trim().slice(0, 140),
        items: cleanItems.slice(0, 15),
        subtotal,
        discount,
        taxRate,
        taxAmount,
        total,
        amountPaid,
        balanceDue,
        paymentStatus,
        payments: editing.payments || [],
        dueDate: editing.dueDate || '',
        notes: (editing.notes || '').trim().slice(0, 1000),
      };

      if (editing.id) {
        await updateDoc(doc(db, 'invoices', editing.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        await logActivity('Updated Invoice', 'Invoice', payload.invoiceNumber, editing.id);
      } else {
        const ref = await addDoc(collection(db, 'invoices'), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Generated Invoice', 'Invoice', payload.invoiceNumber, ref.id);
      }
      setEditing(null);
      onClearDraft?.();
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'invoices');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || payAmount <= 0) return;
    setSaving(true);
    try {
      const nextPayments: PaymentRecord[] = [
        ...(payingInvoice.payments || []),
        {
          id: `pay-${Date.now().toString().slice(-6)}`,
          amount: payAmount,
          method: payMethod,
          date: new Date().toISOString().slice(0, 10),
          reference: payRef.trim(),
        },
      ];
      const newPaid = Number((payingInvoice.amountPaid + payAmount).toFixed(2));
      const newBalance = Math.max(0, Number((payingInvoice.total - newPaid).toFixed(2)));
      const newStatus: PaymentStatus =
        newBalance <= 0 ? 'Paid' : newPaid > 0 ? 'Partially Paid' : 'Unpaid';

      await updateDoc(doc(db, 'invoices', payingInvoice.id), {
        amountPaid: newPaid,
        balanceDue: newBalance,
        paymentStatus: newStatus,
        payments: nextPayments.slice(-25),
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        'Recorded Payment',
        'Invoice',
        `${payingInvoice.invoiceNumber} (${formatCurrency(payAmount, settings.currencySymbol)})`,
        payingInvoice.id
      );
      setPayingInvoice(null);
      setPayRef('');
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `invoices/${payingInvoice.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Invoices & Billing
          </h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Auto-numbered invoices, partial/full payment capture, PDF print sheets, and WhatsApp
            reminders.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Invoice
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#151515] border border-white/10 rounded-lg w-fit no-print">
        {(['All', 'Paid', 'Partially Paid', 'Unpaid', 'Overdue'] as const).map((st) => (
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
                layoutId="inv-status-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-md bg-[#F5BD12]"
              />
            )}
            <span className="relative z-10">{st}</span>
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">Invoice #</th>
                <th className="py-3.5 px-4 font-medium">Client & Vehicle</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Total</th>
                <th className="py-3.5 px-4 font-medium text-right">Balance</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                  <td className="py-3 px-4 font-mono text-xs text-[#F5BD12] tabular-nums">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-white">{inv.customerName}</p>
                    <p className="text-xs text-[#A5A5A5]">{inv.vehicleInfo}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs font-medium ${
                        inv.paymentStatus === 'Paid'
                          ? 'text-[#119447]'
                          : inv.paymentStatus === 'Partially Paid'
                            ? 'text-[#F5BD12]'
                            : 'text-red-400'
                      }`}
                    >
                      {inv.paymentStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                    {formatCurrency(inv.total, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5BD12]">
                    {formatCurrency(inv.balanceDue, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    {inv.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayingInvoice(inv);
                          setPayAmount(inv.balanceDue);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#119447] hover:underline cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        Pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPrintInvoice(inv)}
                      className="inline-flex items-center gap-1 text-xs text-white hover:text-[#F5BD12] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    {inv.balanceDue > 0 && (
                      <a
                        href={buildWhatsAppUrl(
                          inv.customerPhone || '',
                          `Hello ${inv.customerName}, gentle payment reminder from ${settings.businessName} for invoice ${inv.invoiceNumber}. Balance due: ${formatCurrency(inv.balanceDue, settings.currencySymbol)}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#119447] hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Remind
                      </a>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteRecord('invoices', inv.id)}
                        className="text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-10 text-center text-sm text-[#A5A5A5]">
              No invoices match this status filter.
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Invoice Modal */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={handleSaveInvoice}
              className="max-w-3xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                Invoice {editing.invoiceNumber}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  onClearDraft?.();
                }}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Select Customer</label>
                <select
                  value={editing.customerId || ''}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    if (c) {
                      setEditing({
                        ...editing,
                        customerId: c.id,
                        customerName: c.fullName,
                        customerPhone: c.phone,
                        customerEmail: c.email,
                        customerAddress: c.address,
                        vehicleInfo: `${c.vehicleBrand} ${c.vehicleModel}`,
                      });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  <option value="">Manual entry</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} — {c.vehicleBrand} {c.vehicleModel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Customer Name *</label>
                <input
                  required
                  value={editing.customerName || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, customerName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Info *</label>
                <input
                  required
                  value={editing.vehicleInfo || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, vehicleInfo: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Due Date</label>
                <input
                  type="date"
                  value={editing.dueDate || ''}
                  onChange={(e) => setEditing({ ...editing, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Line Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      items: [
                        ...(editing.items || []),
                        { description: '', quantity: 1, unitPrice: 0, total: 0 },
                      ],
                    })
                  }
                  className="text-xs text-[#F5BD12] hover:underline cursor-pointer"
                >
                  + Add Item
                </button>
              </div>
              {(editing.items || []).map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    required
                    placeholder="Service"
                    value={item.description}
                    onChange={(e) => {
                      const next = [...(editing.items || [])];
                      next[idx] = { ...item, description: e.target.value };
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-6 px-2.5 py-2 rounded bg-[#080808] border border-white/15 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...(editing.items || [])];
                      next[idx] = { ...item, quantity: Number(e.target.value) };
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-2 px-2.5 py-2 rounded bg-[#080808] border border-white/15 text-xs text-white font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => {
                      const next = [...(editing.items || [])];
                      next[idx] = { ...item, unitPrice: Number(e.target.value) };
                      setEditing({ ...editing, items: next });
                    }}
                    className="col-span-3 px-2.5 py-2 rounded bg-[#080808] border border-white/15 text-xs text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        items: (editing.items || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="col-span-1 text-red-400 cursor-pointer"
                  >
                    <X className="w-4 h-4 mx-auto" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">
                  Discount ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.discount || 0}
                  onChange={(e) =>
                    setEditing({ ...editing, discount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={editing.taxRate ?? settings.taxRate}
                  onChange={(e) =>
                    setEditing({ ...editing, taxRate: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  onClearDraft?.();
                }}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
              >
                {saving ? 'Generating...' : 'Save Invoice'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Record Payment Modal */}
      <AnimatePresence>
        {payingInvoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={handleRecordPayment}
              className="max-w-md w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4"
            >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Record Payment · {payingInvoice.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="text-[#A5A5A5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#A5A5A5]">
              Remaining balance:{' '}
              <span className="font-mono text-[#F5BD12]">
                {formatCurrency(payingInvoice.balanceDue, settings.currencySymbol)}
              </span>
            </p>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Amount *</label>
              <input
                type="number"
                required
                min={0.01}
                step="0.01"
                max={payingInvoice.balanceDue}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentRecord['method'])}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              >
                {(['Card', 'Cash', 'Bank Transfer', 'UPI', 'Online'] as const).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Reference / Receipt #</label>
              <input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Transaction ID"
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#119447] text-white text-xs font-semibold hover:bg-[#0e7d3b] cursor-pointer"
              >
                {saving ? 'Recording...' : 'Confirm Payment'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Printable / Save PDF Invoice Sheet */}
      <AnimatePresence>
        {printInvoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl w-full bg-white text-[#080808] rounded-xl p-8 space-y-6"
            >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold">{settings.businessName}</h2>
                <p className="text-xs text-neutral-500">{settings.tagline}</p>
                <p className="text-xs text-neutral-600 mt-1">{settings.address}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold">{printInvoice.invoiceNumber}</p>
                <p className="text-xs text-neutral-500">Status: {printInvoice.paymentStatus}</p>
                <p className="text-xs text-neutral-500">Due: {printInvoice.dueDate || '—'}</p>
              </div>
            </div>

            <div className="text-sm space-y-1">
              <p className="font-semibold">Billed To: {printInvoice.customerName}</p>
              <p className="text-xs text-neutral-600">
                Vehicle: {printInvoice.vehicleInfo} · {printInvoice.customerPhone || ''}
              </p>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-neutral-300 text-xs text-neutral-500">
                  <th className="py-2 text-left">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {printInvoice.items.map((it, i) => (
                  <tr key={i}>
                    <td className="py-2">{it.description}</td>
                    <td className="py-2 text-right font-mono">{it.quantity}</td>
                    <td className="py-2 text-right font-mono">
                      {formatCurrency(it.unitPrice, settings.currencySymbol)}
                    </td>
                    <td className="py-2 text-right font-mono">
                      {formatCurrency(it.total, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-neutral-300 pt-3 space-y-1 text-sm text-right font-mono">
              <p>Subtotal: {formatCurrency(printInvoice.subtotal, settings.currencySymbol)}</p>
              {printInvoice.discount > 0 && (
                <p>Discount: -{formatCurrency(printInvoice.discount, settings.currencySymbol)}</p>
              )}
              <p>
                Tax ({printInvoice.taxRate}%):{' '}
                {formatCurrency(printInvoice.taxAmount, settings.currencySymbol)}
              </p>
              <p className="text-base font-bold">
                Total: {formatCurrency(printInvoice.total, settings.currencySymbol)}
              </p>
              <p className="text-xs text-emerald-700">
                Paid: {formatCurrency(printInvoice.amountPaid, settings.currencySymbol)} · Balance
                Due: {formatCurrency(printInvoice.balanceDue, settings.currencySymbol)}
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-4 no-print">
              <button
                type="button"
                onClick={() => setPrintInvoice(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-xs font-medium cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#080808] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / Save as PDF
              </button>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const PaymentsModule: React.FC = () => {
  const { settings } = useStudio();
  const { invoices } = useCrmData();

  const allPayments = useMemo(() => {
    const rows: {
      paymentId: string;
      invoiceNumber: string;
      customerName: string;
      date: string;
      method: string;
      reference: string;
      amount: number;
    }[] = [];
    for (const inv of invoices) {
      for (const p of inv.payments || []) {
        rows.push({
          paymentId: p.id,
          invoiceNumber: inv.invoiceNumber,
          customerName: inv.customerName,
          date: p.date,
          method: p.method,
          reference: p.reference || '—',
          amount: p.amount,
        });
      }
    }
    return rows;
  }, [invoices]);

  const totalCollected = allPayments.reduce((s, p) => s + p.amount, 0);
  const totalOutstanding = invoices.reduce((s, i) => s + i.balanceDue, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Payments Ledger</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Track collected studio revenue and outstanding invoice balances.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportToCsv(
              'carspaa-payments.csv',
              ['Invoice #', 'Customer', 'Date', 'Method', 'Reference', 'Amount'],
              allPayments.map((p) => [
                p.invoiceNumber,
                p.customerName,
                p.date,
                p.method,
                p.reference,
                p.amount,
              ])
            )
          }
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-white/15 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-[#A5A5A5]">Total Collected</p>
          <p className="font-mono text-2xl font-semibold text-[#119447] tabular-nums mt-1">
            {formatCurrency(totalCollected, settings.currencySymbol)}
          </p>
        </div>
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-[#A5A5A5]">Outstanding Receivables</p>
          <p className="font-mono text-2xl font-semibold text-[#F5BD12] tabular-nums mt-1">
            {formatCurrency(totalOutstanding, settings.currencySymbol)}
          </p>
        </div>
      </div>

      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">Date</th>
                <th className="py-3.5 px-4 font-medium">Invoice #</th>
                <th className="py-3.5 px-4 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Method</th>
                <th className="py-3.5 px-4 font-medium">Reference</th>
                <th className="py-3.5 px-4 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {allPayments.map((p) => (
                <tr key={p.paymentId} className="hover:bg-white/[0.04] transition-colors duration-150">
                  <td className="py-3 px-4 font-mono text-xs text-[#A5A5A5] tabular-nums">
                    {p.date}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#F5BD12]">
                    {p.invoiceNumber}
                  </td>
                  <td className="py-3 px-4 text-white">{p.customerName}</td>
                  <td className="py-3 px-4 text-xs text-[#D4D4D4]">{p.method}</td>
                  <td className="py-3 px-4 font-mono text-xs text-[#A5A5A5]">
                    {p.reference}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#119447]">
                    {formatCurrency(p.amount, settings.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {allPayments.length === 0 && (
            <div className="p-10 text-center text-sm text-[#A5A5A5] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-[#A5A5A5]" />
              <span>No payments recorded yet. Record payments from the Invoices tab.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
