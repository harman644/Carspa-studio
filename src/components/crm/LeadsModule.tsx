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
  MessageCircle,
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
import { Lead, LeadSource, LeadStage } from '../../types/crm';

const LEAD_STAGES: LeadStage[] = [
  'New Lead',
  'Contacted',
  'Interested',
  'Quotation Sent',
  'Follow-up',
  'Converted',
  'Lost',
];

const LEAD_SOURCES: LeadSource[] = [
  'Website',
  'Instagram',
  'Facebook',
  'WhatsApp',
  'Phone call',
  'Walk-in',
  'Referral',
];

export const LeadsModule: React.FC = () => {
  const { settings, staffProfile, staffRole, services } = useStudio();
  const { leads, staffList, refreshAll, logActivity, deleteRecord } = useCrmData();

  const [viewMode, setViewMode] = useState<'pipeline' | 'list'>('pipeline');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [editingLead, setEditingLead] = useState<Partial<Lead> | null>(null);
  const [commNote, setCommNote] = useState('');
  const [saving, setSaving] = useState(false);

  const canDelete = staffRole === 'Super Admin' || staffRole === 'Manager';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        (l.vehicleInfo || '').toLowerCase().includes(q) ||
        (l.serviceInterest || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, sourceFilter]);

  const handleStageChange = async (lead: Lead, newStage: LeadStage) => {
    try {
      await updateDoc(doc(db, 'leads', lead.id), {
        stage: newStage,
        updatedAt: serverTimestamp(),
      });
      await logActivity('Updated Lead Stage', 'Lead', `${lead.name} -> ${newStage}`, lead.id);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `leads/${lead.id}`);
    }
  };

  const handleConvertToCustomer = async (lead: Lead) => {
    if (lead.convertedCustomerId) return;
    setSaving(true);
    try {
      const parts = (lead.vehicleInfo || '').trim().split(' ');
      const brand = parts[0] || 'Unspecified';
      const model = parts.slice(1).join(' ') || 'Vehicle';

      const custRef = await addDoc(collection(db, 'customers'), {
        customerCode: `CS-${Date.now().toString().slice(-5)}`,
        fullName: lead.name,
        phone: lead.phone,
        email: lead.email || '',
        address: '',
        lat: settings.lat,
        lng: settings.lng,
        vehicleBrand: brand,
        vehicleModel: model,
        vehicleReg: '',
        notes: `Converted from ${lead.source} lead. ${lead.notes || ''}`.trim(),
        totalBookings: 0,
        totalSpending: 0,
        lifetimeValue: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'leads', lead.id), {
        stage: 'Converted',
        convertedCustomerId: custRef.id,
        updatedAt: serverTimestamp(),
      });

      await logActivity('Converted Lead', 'Lead', `${lead.name} converted to Customer`, lead.id);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'leads');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    setSaving(true);
    try {
      const assigned = staffList.find((s) => s.id === editingLead.assignedStaffId);
      const nextLog = [...(editingLead.communicationLog || [])];
      if (commNote.trim()) {
        nextLog.push({
          date: new Date().toISOString().slice(0, 10),
          channel: editingLead.source || 'Phone call',
          summary: commNote.trim().slice(0, 200),
          author: staffProfile?.name || 'Staff',
        });
      }

      const payload = {
        name: (editingLead.name || '').trim().slice(0, 120),
        phone: (editingLead.phone || '').trim().slice(0, 40),
        email: (editingLead.email || '').trim().slice(0, 120),
        vehicleInfo: (editingLead.vehicleInfo || '').trim().slice(0, 140),
        serviceInterest: (editingLead.serviceInterest || '').trim().slice(0, 120),
        source: (editingLead.source || 'Website') as LeadSource,
        stage: (editingLead.stage || 'New Lead') as LeadStage,
        ...(assigned ? { assignedStaffId: assigned.id, assignedStaffName: assigned.name } : {}),
        followUpDate: editingLead.followUpDate || '',
        notes: (editingLead.notes || '').trim().slice(0, 1500),
        communicationLog: nextLog.slice(-25),
      };

      if (editingLead.id) {
        await updateDoc(doc(db, 'leads', editingLead.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        await logActivity('Updated Lead', 'Lead', payload.name, editingLead.id);
      } else {
        const ref = await addDoc(collection(db, 'leads'), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Added Lead', 'Lead', payload.name, ref.id);
      }

      setEditingLead(null);
      setCommNote('');
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'leads');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Lead Pipeline</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Track inbound enquiries from all channels, assign advisors, and convert to customers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center p-1 bg-[#151515] border border-white/10 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('pipeline')}
              className={`relative px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'pipeline' ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
              }`}
            >
              {viewMode === 'pipeline' && (
                <motion.span
                  layoutId="leads-view-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-md bg-[#F5BD12]"
                />
              )}
              <span className="relative z-10">Sales Pipeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`relative px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'list' ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
              }`}
            >
              {viewMode === 'list' && (
                <motion.span
                  layoutId="leads-view-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-md bg-[#F5BD12]"
                />
              )}
              <span className="relative z-10">Table View</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setCommNote('');
              setEditingLead({
                name: '',
                phone: '',
                email: '',
                vehicleInfo: '',
                serviceInterest: services[0]?.name || 'Ceramic Coating',
                source: 'Phone call',
                stage: 'New Lead',
                communicationLog: [],
              });
            }}
            className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#A5A5A5] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads by name, phone, vehicle, or service..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#151515] border border-white/10 text-sm text-white focus:border-[#F5BD12] focus:outline-none"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg bg-[#151515] border border-white/10 text-sm text-white"
        >
          <option value="All">All Lead Sources</option>
          {LEAD_SOURCES.map((src) => (
            <option key={src} value={src}>
              {src}
            </option>
          ))}
        </select>
      </div>

      {/* Pipeline Kanban View vs List View */}
      <AnimatePresence mode="wait">
      {viewMode === 'pipeline' ? (
        <motion.div
          key="pipeline"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {LEAD_STAGES.map((stage) => {
            const stageLeads = filtered.filter((l) => l.stage === stage);
            return (
              <div
                key={stage}
                className="bg-[#151515] border border-white/10 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="font-display text-sm font-semibold text-white">
                    {stage}
                  </span>
                  <span className="font-mono text-xs text-[#F5BD12] tabular-nums">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="bg-[#080808] border border-white/10 hover:border-[#F5BD12]/40 hover:-translate-y-0.5 transition-all duration-200 rounded-lg p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm text-white">{lead.name}</p>
                          <p className="text-xs text-[#A5A5A5]">
                            {lead.source} · {lead.serviceInterest || 'General'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCommNote('');
                            setEditingLead(lead);
                          }}
                          className="text-xs text-[#F5BD12] hover:underline cursor-pointer shrink-0"
                        >
                          Edit
                        </button>
                      </div>
                      {lead.vehicleInfo && (
                        <p className="text-xs text-[#D4D4D4]">{lead.vehicleInfo}</p>
                      )}
                      {lead.followUpDate && (
                        <p className="text-[11px] font-mono text-[#A5A5A5]">
                          Follow-up: {lead.followUpDate}
                        </p>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <a
                          href={buildWhatsAppUrl(
                            lead.phone,
                            `Hello ${lead.name}, following up from ${settings.businessName} regarding ${lead.serviceInterest || 'your vehicle detailing enquiry'}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#119447] hover:underline"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>

                        {!lead.convertedCustomerId && stage !== 'Converted' ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleConvertToCustomer(lead)}
                            className="inline-flex items-center gap-1 text-xs text-[#F5BD12] hover:underline cursor-pointer"
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" />
                            Convert
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#119447]">Converted</span>
                        )}
                      </div>
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <p className="text-xs text-[#A5A5A5] py-4 text-center">No leads</p>
                  )}
                </div>
              </div>
            );
          })}
        </motion.div>
      ) : (
        /* List Table View */
        <motion.div
          key="list"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                  <th className="py-3.5 px-4 font-medium">Lead</th>
                  <th className="py-3.5 px-4 font-medium">Source & Interest</th>
                  <th className="py-3.5 px-4 font-medium">Stage</th>
                  <th className="py-3.5 px-4 font-medium">Follow-up</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{lead.name}</p>
                      <p className="text-xs text-[#A5A5A5]">{lead.phone}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-white">{lead.serviceInterest || 'General'}</p>
                      <p className="text-xs text-[#A5A5A5]">
                        {lead.source} · {lead.vehicleInfo || 'No vehicle'}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={lead.stage}
                        onChange={(e) =>
                          handleStageChange(lead, e.target.value as LeadStage)
                        }
                        className="px-2.5 py-1.5 rounded bg-[#080808] border border-white/15 text-xs text-white"
                      >
                        {LEAD_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#A5A5A5] tabular-nums">
                      {lead.followUpDate || '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {!lead.convertedCustomerId && (
                        <button
                          type="button"
                          onClick={() => handleConvertToCustomer(lead)}
                          className="text-xs text-[#119447] hover:underline cursor-pointer"
                        >
                          Convert
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCommNote('');
                          setEditingLead(lead);
                        }}
                        className="text-xs text-[#F5BD12] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteRecord('leads', lead.id)}
                          className="text-xs text-red-400 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Add / Edit Lead Modal */}
      <AnimatePresence>
        {editingLead && (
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
              onSubmit={handleSaveLead}
              className="max-w-2xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingLead.id ? 'Manage Lead' : 'New Lead'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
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
                  value={editingLead.name || ''}
                  onChange={(e) => setEditingLead({ ...editingLead, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Phone *</label>
                <input
                  required
                  value={editingLead.phone || ''}
                  onChange={(e) => setEditingLead({ ...editingLead, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Source</label>
                <select
                  value={editingLead.source || 'Website'}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, source: e.target.value as LeadSource })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  {LEAD_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Stage</label>
                <select
                  value={editingLead.stage || 'New Lead'}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, stage: e.target.value as LeadStage })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Info</label>
                <input
                  value={editingLead.vehicleInfo || ''}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, vehicleInfo: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Service Interest</label>
                <select
                  value={editingLead.serviceInterest || ''}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, serviceInterest: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Assign to Staff</label>
                <select
                  value={editingLead.assignedStaffId || ''}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, assignedStaffId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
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
                <label className="block text-xs text-[#A5A5A5] mb-1">Follow-up Date</label>
                <input
                  type="date"
                  value={editingLead.followUpDate || ''}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, followUpDate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Notes</label>
              <textarea
                rows={2}
                value={editingLead.notes || ''}
                onChange={(e) => setEditingLead({ ...editingLead, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="space-y-2 border-t border-white/10 pt-3">
              <label className="block text-xs text-[#F5BD12]">
                Log New Communication Entry
              </label>
              <input
                type="text"
                value={commNote}
                onChange={(e) => setCommNote(e.target.value)}
                placeholder="e.g. Called client and sent PPF quote via WhatsApp"
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
              {(editingLead.communicationLog || []).length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto pt-1">
                  {(editingLead.communicationLog || []).map((entry, idx) => (
                    <div
                      key={idx}
                      className="text-xs text-[#A5A5A5] bg-[#080808] px-3 py-2 rounded border border-white/5"
                    >
                      <span className="font-mono text-white">{entry.date}</span> ·{' '}
                      <span>{entry.summary}</span> ({entry.author})
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Lead'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
