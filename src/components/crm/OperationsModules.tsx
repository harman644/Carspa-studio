import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Bell,
  Check,
  Download,
  Edit3,
  Image as ImageIcon,
  MessageCircle,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCrmData } from '../../context/CrmDataContext';
import { useStudio } from '../../context/StudioContext';
import {
  STUDIO_IMAGES,
  initializeStudioCatalogInFirestore,
} from '../../data/defaults';
import { exportToCsv } from '../../lib/csv';
import { OperationType, db, handleFirestoreError } from '../../lib/firebase';
import { buildWhatsAppUrl, formatCurrency, formatPackagePrice } from '../../lib/whatsapp';
import {
  AdminConfig,
  CrmNotification,
  GalleryCategory,
  GalleryItem,
  InventoryItem,
  ServiceItem,
  ServicePackage,
  StaffMember,
  StaffRole,
  StudioSettings,
} from '../../types/crm';

const GALLERY_CATEGORIES: GalleryCategory[] = [
  'Before & After',
  'Ceramic Coating',
  'PPF Installations',
  'Paint Correction',
  'Interior Detailing',
  'Customer Vehicles',
];

const STAFF_ROLES: StaffRole[] = [
  'Super Admin',
  'Manager',
  'Sales Executive',
  'Detailing Technician',
];

const NOTIF_TYPES: CrmNotification['type'][] = [
  'Appointment',
  'Quotation',
  'Follow-up',
  'Payment',
  'Completion',
  'Repeat Service',
  'Birthday',
  'Inventory',
];

export const ServicesManagerModule: React.FC = () => {
  const { services, gallery, settings, catalogLoadedFromDb, refreshPublicCatalog, staffRole } =
    useStudio();
  const { logActivity } = useCrmData();

  const [subTab, setSubTab] = useState<'services' | 'gallery'>('services');
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [editingGallery, setEditingGallery] = useState<Partial<GalleryItem> | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canManageCatalog = staffRole === 'Super Admin' || staffRole === 'Manager';

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setFeedback(null);
    try {
      await initializeStudioCatalogInFirestore();
      await refreshPublicCatalog();
      await logActivity('Synced Catalog', 'Services', 'Initialized default services and gallery in Firestore');
      setFeedback('Default studio services & gallery synced to database.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'services');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    setSaving(true);
    setFeedback(null);

    try {
      const cleanPackages: ServicePackage[] = editingService.packages.slice(0, 8).map((pkg, idx) => ({
        id: pkg.id || `pkg-${idx + 1}`,
        name: pkg.name.trim().slice(0, 80) || 'Package',
        description: pkg.description.trim().slice(0, 240),
        price: Math.max(0, Number(pkg.price) || 0),
        duration: pkg.duration.trim().slice(0, 60) || editingService.duration,
        ...(pkg.warranty ? { warranty: pkg.warranty.trim().slice(0, 60) } : {}),
        highlights: (pkg.highlights || []).filter(Boolean).slice(0, 6),
      }));

      const payload = {
        name: editingService.name.trim().slice(0, 100),
        slug: editingService.slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 80),
        category: editingService.category.trim().slice(0, 60),
        tagline: (editingService.tagline || '').trim().slice(0, 180),
        description: editingService.description.trim().slice(0, 2000),
        duration: editingService.duration.trim().slice(0, 80),
        imageKey: (editingService.imageKey || STUDIO_IMAGES.ceramic).trim().slice(0, 120),
        benefits: editingService.benefits.filter(Boolean).slice(0, 12),
        features: editingService.features.filter(Boolean).slice(0, 12),
        packages: cleanPackages,
        faqs: editingService.faqs.slice(0, 10),
        active: Boolean(editingService.active),
        sortOrder: Number(editingService.sortOrder) || 1,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'services', editingService.id), payload);
      await logActivity('Updated Service', 'Service', payload.name, editingService.id);
      await refreshPublicCatalog();
      setEditingService(null);
      setFeedback(`Saved changes to ${payload.name}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `services/${editingService.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGallery) return;
    setSaving(true);
    setFeedback(null);

    try {
      const baseFields = {
        title: (editingGallery.title || '').trim().slice(0, 120),
        category: (editingGallery.category || 'Ceramic Coating') as GalleryCategory,
        vehicleName: (editingGallery.vehicleName || '').trim().slice(0, 100),
        description: (editingGallery.description || '').trim().slice(0, 600),
        imageUrl: (editingGallery.imageUrl || STUDIO_IMAGES.hero).trim().slice(0, 500),
        ...(editingGallery.beforeImageUrl
          ? { beforeImageUrl: editingGallery.beforeImageUrl.trim().slice(0, 500) }
          : {}),
        isBeforeAfter: Boolean(editingGallery.isBeforeAfter),
        featured: Boolean(editingGallery.featured),
      };

      if (editingGallery.id && editingGallery.createdAt) {
        await updateDoc(doc(db, 'gallery', editingGallery.id), {
          ...baseFields,
          updatedAt: serverTimestamp(),
        });
        await logActivity('Updated Gallery Item', 'Gallery', baseFields.title, editingGallery.id);
      } else if (editingGallery.id) {
        await setDoc(doc(db, 'gallery', editingGallery.id), {
          ...baseFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Saved Gallery Item', 'Gallery', baseFields.title, editingGallery.id);
      } else {
        const ref = await addDoc(collection(db, 'gallery'), {
          ...baseFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Added Gallery Item', 'Gallery', baseFields.title, ref.id);
      }

      await refreshPublicCatalog();
      setEditingGallery(null);
      setFeedback(`Gallery updated: ${baseFields.title}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'gallery');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGallery = async (item: GalleryItem) => {
    try {
      await deleteDoc(doc(db, 'gallery', item.id));
      await logActivity('Deleted Gallery Item', 'Gallery', item.title, item.id);
      await refreshPublicCatalog();
      setFeedback(`Removed "${item.title}" from gallery.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `gallery/${item.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Services, Packages & Gallery
          </h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Edit public detailing treatments, configure package pricing, and curate before/after
            showcase photos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!catalogLoadedFromDb && canManageCatalog && (
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncCatalog}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-[#F5BD12]/40 text-xs font-medium text-[#F5BD12] hover:bg-[#F5BD12]/10 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync Default Catalog
            </button>
          )}
          {subTab === 'gallery' && (
            <button
              type="button"
              onClick={() =>
                setEditingGallery({
                  title: '',
                  category: 'Ceramic Coating',
                  vehicleName: '',
                  description: '',
                  imageUrl: STUDIO_IMAGES.ceramic,
                  beforeImageUrl: '',
                  isBeforeAfter: false,
                  featured: true,
                })
              }
              className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Gallery Photo
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#151515] border border-white/10 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('services')}
          className={`relative inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
            subTab === 'services' ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
          }`}
        >
          {subTab === 'services' && (
            <motion.span
              layoutId="ops-catalog-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-md bg-[#F5BD12]"
            />
          )}
          <Sparkles className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">Services & Packages ({services.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('gallery')}
          className={`relative inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
            subTab === 'gallery' ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
          }`}
        >
          {subTab === 'gallery' && (
            <motion.span
              layoutId="ops-catalog-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-md bg-[#F5BD12]"
            />
          )}
          <ImageIcon className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">Gallery Showcase ({gallery.length})</span>
        </button>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3 rounded-lg bg-[#119447]/15 border border-[#119447]/40 text-xs text-white flex items-center justify-between"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[#A5A5A5] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
      {subTab === 'services' && (
        <motion.div
          key="services-grid"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {services.map((svc) => (
            <div
              key={svc.id}
              className="bg-[#151515] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-[#F5BD12]">{svc.category}</p>
                    <h2 className="font-display text-lg font-semibold text-white">{svc.name}</h2>
                    <p className="text-xs text-[#A5A5A5] mt-0.5">Duration: {svc.duration}</p>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      svc.active ? 'text-[#119447]' : 'text-[#A5A5A5]'
                    }`}
                  >
                    {svc.active ? 'Active' : 'Hidden'}
                  </span>
                </div>

                <p className="text-xs text-[#D4D4D4] line-clamp-2">{svc.tagline}</p>

                <div className="border-t border-white/10 pt-3 space-y-1.5">
                  <p className="text-[11px] text-[#A5A5A5] font-medium">
                    Packages ({svc.packages.length})
                  </p>
                  {svc.packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="flex items-center justify-between text-xs bg-[#080808] px-3 py-2 rounded-lg border border-white/5"
                    >
                      <span className="text-white truncate pr-2">{pkg.name}</span>
                      <span className="font-mono text-[#F5BD12] shrink-0 tabular-nums">
                        {formatPackagePrice(pkg.price, settings.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {canManageCatalog && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingService(JSON.parse(JSON.stringify(svc)) as ServiceItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 text-xs font-medium text-white hover:border-[#F5BD12] hover:text-[#F5BD12] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Service & Pricing
                  </button>
                </div>
              )}
            </div>
          ))}
        </motion.div>
      )}

      {subTab === 'gallery' && (
        <motion.div
          key="gallery-grid"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {gallery.map((item) => (
            <div
              key={item.id}
              className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#080808] relative overflow-hidden">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {item.isBeforeAfter && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-1 rounded bg-[#080808]/85 text-[11px] font-medium text-[#F5BD12] border border-[#F5BD12]/40">
                    Before / After
                  </span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#119447] font-medium">{item.category}</p>
                  <h3 className="font-display text-base font-semibold text-white mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#A5A5A5]">{item.vehicleName}</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setEditingGallery({ ...item })}
                    className="inline-flex items-center gap-1 text-xs text-white hover:text-[#F5BD12] px-2 py-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  {canManageCatalog && (
                    <button
                      type="button"
                      onClick={() => handleDeleteGallery(item)}
                      className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 px-2 py-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </motion.div>
      )}
      </AnimatePresence>

      {/* Edit Service Modal */}
      <AnimatePresence>
        {editingService && (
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
              onSubmit={handleSaveService}
              className="max-w-3xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                Edit {editingService.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Service Title *</label>
                <input
                  required
                  value={editingService.name}
                  onChange={(e) =>
                    setEditingService({ ...editingService, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Category *</label>
                <input
                  required
                  value={editingService.category}
                  onChange={(e) =>
                    setEditingService({ ...editingService, category: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Estimated Duration *</label>
                <input
                  required
                  value={editingService.duration}
                  onChange={(e) =>
                    setEditingService({ ...editingService, duration: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="flex items-center gap-3 pt-5">
                <input
                  id="svc-active"
                  type="checkbox"
                  checked={editingService.active}
                  onChange={(e) =>
                    setEditingService({ ...editingService, active: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#119447]"
                />
                <label htmlFor="svc-active" className="text-xs text-white">
                  Visible on public website & booking form
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A5A5A5] mb-1">Tagline</label>
                <input
                  value={editingService.tagline}
                  onChange={(e) =>
                    setEditingService({ ...editingService, tagline: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A5A5A5] mb-1">Full Description *</label>
                <textarea
                  required
                  rows={3}
                  value={editingService.description}
                  onChange={(e) =>
                    setEditingService({ ...editingService, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Packages Editor */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Packages & Pricing</h3>
                  <p className="text-[11px] text-[#A5A5A5]">
                    Set price to 0 to display &ldquo;Quote on Request&rdquo; on public pages.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingService({
                      ...editingService,
                      packages: [
                        ...editingService.packages,
                        {
                          id: `pkg-${Date.now().toString().slice(-4)}`,
                          name: 'New Package',
                          description: '',
                          price: 0,
                          duration: editingService.duration,
                          highlights: ['Studio Inspection'],
                        },
                      ],
                    })
                  }
                  className="text-xs text-[#F5BD12] hover:underline cursor-pointer"
                >
                  + Add Package
                </button>
              </div>

              <div className="space-y-3">
                {editingService.packages.map((pkg, idx) => (
                  <div
                    key={pkg.id || idx}
                    className="p-4 rounded-lg bg-[#080808] border border-white/10 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] text-[#A5A5A5] mb-1">
                          Package Name
                        </label>
                        <input
                          required
                          value={pkg.name}
                          onChange={(e) => {
                            const next = [...editingService.packages];
                            next[idx] = { ...pkg, name: e.target.value };
                            setEditingService({ ...editingService, packages: next });
                          }}
                          className="w-full px-2.5 py-1.5 rounded bg-[#151515] border border-white/15 text-xs text-white"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-[#A5A5A5] mb-1">
                          Price ({settings.currencySymbol})
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={pkg.price}
                          onChange={(e) => {
                            const next = [...editingService.packages];
                            next[idx] = { ...pkg, price: Number(e.target.value) };
                            setEditingService({ ...editingService, packages: next });
                          }}
                          className="w-full px-2.5 py-1.5 rounded bg-[#151515] border border-white/15 text-xs text-white font-mono"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-[#A5A5A5] mb-1">Duration</label>
                        <input
                          value={pkg.duration}
                          onChange={(e) => {
                            const next = [...editingService.packages];
                            next[idx] = { ...pkg, duration: e.target.value };
                            setEditingService({ ...editingService, packages: next });
                          }}
                          className="w-full px-2.5 py-1.5 rounded bg-[#151515] border border-white/15 text-xs text-white"
                        />
                      </div>
                      <div className="sm:col-span-1 flex items-end justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const next = editingService.packages.filter((_, i) => i !== idx);
                            setEditingService({ ...editingService, packages: next });
                          }}
                          className="p-1.5 text-red-400 hover:bg-red-500/10 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      placeholder="Package description"
                      value={pkg.description}
                      onChange={(e) => {
                        const next = [...editingService.packages];
                        next[idx] = { ...pkg, description: e.target.value };
                        setEditingService({ ...editingService, packages: next });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#151515] border border-white/15 text-xs text-white"
                    />
                    <input
                      placeholder="Highlights (comma-separated)"
                      value={(pkg.highlights || []).join(', ')}
                      onChange={(e) => {
                        const next = [...editingService.packages];
                        next[idx] = {
                          ...pkg,
                          highlights: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        };
                        setEditingService({ ...editingService, packages: next });
                      }}
                      className="w-full px-2.5 py-1.5 rounded bg-[#151515] border border-white/15 text-xs text-[#D4D4D4]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Service'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Add/Edit Gallery Modal */}
      <AnimatePresence>
        {editingGallery && (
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
              onSubmit={handleSaveGallery}
              className="max-w-xl w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingGallery.id ? 'Edit Gallery Item' : 'Add Gallery Item'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingGallery(null)}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A5A5A5] mb-1">Title *</label>
                <input
                  required
                  value={editingGallery.title || ''}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Category *</label>
                <select
                  value={editingGallery.category || 'Ceramic Coating'}
                  onChange={(e) =>
                    setEditingGallery({
                      ...editingGallery,
                      category: e.target.value as GalleryCategory,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                >
                  {GALLERY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Vehicle Name *</label>
                <input
                  required
                  value={editingGallery.vehicleName || ''}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, vehicleName: e.target.value })
                  }
                  placeholder="e.g. Porsche 911 GT3"
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A5A5A5] mb-1">
                  Primary / After Image URL *
                </label>
                <input
                  required
                  value={editingGallery.imageUrl || ''}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, imageUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <input
                  id="gal-ba"
                  type="checkbox"
                  checked={Boolean(editingGallery.isBeforeAfter)}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, isBeforeAfter: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#F5BD12]"
                />
                <label htmlFor="gal-ba" className="text-xs text-white">
                  Enable interactive Before / After slider comparison
                </label>
              </div>
              {editingGallery.isBeforeAfter && (
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#A5A5A5] mb-1">Before Image URL</label>
                  <input
                    value={editingGallery.beforeImageUrl || ''}
                    onChange={(e) =>
                      setEditingGallery({ ...editingGallery, beforeImageUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A5A5A5] mb-1">Notes / Result Summary</label>
                <textarea
                  rows={2}
                  value={editingGallery.description || ''}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingGallery(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Photo'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface StaffInviteRow {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  invitedBy: string;
}

export const StaffModule: React.FC = () => {
  const { staffProfile, staffRole, user } = useStudio();
  const { staffList, appointments, refreshAll, logActivity } = useCrmData();

  const [invites, setInvites] = useState<StaffInviteRow[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('Detailing Technician');
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [saving, setSaving] = useState(false);

  const isManagerOrAdmin = staffRole === 'Super Admin' || staffRole === 'Manager';
  const isSuperAdmin = staffRole === 'Super Admin';

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    void (async () => {
      try {
        const snap = await getDocs(collection(db, 'staffInvites'));
        setInvites(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffInviteRow, 'id'>) }))
        );
      } catch (err) {
        console.warn('Invites load note:', err);
      }
    })();
  }, [isManagerOrAdmin, staffList.length]);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailLower = inviteEmail.trim().toLowerCase();
    if (!emailLower) return;
    setSaving(true);
    try {
      await setDoc(doc(db, 'staffInvites', emailLower), {
        email: emailLower,
        name: inviteName.trim().slice(0, 100),
        role: inviteRole,
        invitedBy: user?.uid || staffProfile?.id || 'admin',
        createdAt: serverTimestamp(),
      });
      await logActivity('Invited Staff Member', 'Staff', `${inviteName.trim()} (${inviteRole})`);
      setInvites((prev) => [
        {
          id: emailLower,
          email: emailLower,
          name: inviteName.trim(),
          role: inviteRole,
          invitedBy: user?.uid || '',
        },
        ...prev.filter((i) => i.id !== emailLower),
      ]);
      setInviteOpen(false);
      setInviteEmail('');
      setInviteName('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `staffInvites/${emailLower}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeInvite = async (emailKey: string) => {
    try {
      await deleteDoc(doc(db, 'staffInvites', emailKey));
      setInvites((prev) => prev.filter((i) => i.id !== emailKey));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `staffInvites/${emailKey}`);
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSaving(true);
    try {
      const payload = isManagerOrAdmin
        ? {
            name: editingStaff.name.trim().slice(0, 100),
            phone: (editingStaff.phone || '').trim().slice(0, 40),
            role: editingStaff.role,
            status: editingStaff.status,
            workingHours: editingStaff.workingHours.trim().slice(0, 80),
            specialization: (editingStaff.specialization || '').trim().slice(0, 120),
            completedJobs: Math.max(0, Number(editingStaff.completedJobs) || 0),
            updatedAt: serverTimestamp(),
          }
        : {
            phone: (editingStaff.phone || '').trim().slice(0, 40),
            workingHours: editingStaff.workingHours.trim().slice(0, 80),
            specialization: (editingStaff.specialization || '').trim().slice(0, 120),
            updatedAt: serverTimestamp(),
          };

      await updateDoc(doc(db, 'staff', editingStaff.id), payload);
      await logActivity('Updated Staff Profile', 'Staff', editingStaff.name, editingStaff.id);
      setEditingStaff(null);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `staff/${editingStaff.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (member: StaffMember) => {
    if (!isSuperAdmin || member.id === user?.uid) return;
    try {
      await deleteDoc(doc(db, 'staff', member.id));
      await logActivity('Removed Staff', 'Staff', member.name, member.id);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `staff/${member.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Staff & Role Access</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Authorize team members via verified Google sign-in and track bay assignments.
          </p>
        </div>

        {isManagerOrAdmin && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Invite Staff Member
          </button>
        )}
      </div>

      {/* Staff Roster Table */}
      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">Staff Member</th>
                <th className="py-3.5 px-4 font-medium">Role</th>
                <th className="py-3.5 px-4 font-medium">Working Hours</th>
                <th className="py-3.5 px-4 font-medium text-right">Assigned Jobs</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {staffList.map((member) => {
                const assignedCount = appointments.filter(
                  (a) => a.assignedStaffId === member.id
                ).length;
                const canEditThis = isManagerOrAdmin || member.id === user?.uid;

                return (
                  <tr key={member.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{member.name}</p>
                      <p className="text-xs text-[#A5A5A5] font-mono">{member.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#F5BD12] font-medium">{member.role}</td>
                    <td className="py-3 px-4 text-xs text-[#D4D4D4]">{member.workingHours}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                      {assignedCount + (member.completedJobs || 0)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          member.status === 'Active' ? 'text-[#119447]' : 'text-red-400'
                        }
                      >
                        {member.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {canEditThis && (
                        <button
                          type="button"
                          onClick={() => setEditingStaff({ ...member })}
                          className="text-xs text-white hover:text-[#F5BD12] cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      {isSuperAdmin && member.id !== user?.uid && (
                        <button
                          type="button"
                          onClick={() => handleDeleteStaff(member)}
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Invites */}
      {isManagerOrAdmin && invites.length > 0 && (
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Pending Staff Invitations
          </h2>
          <p className="text-xs text-[#A5A5A5]">
            Once the invited user signs in at /admin with Google using the exact email below, their
            role activates automatically.
          </p>
          <div className="divide-y divide-white/10">
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="py-2.5 flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <span className="font-medium text-white">{inv.name}</span>
                  <span className="text-[#A5A5A5] font-mono ml-2">{inv.email}</span>
                  <span className="text-[#F5BD12] ml-2">({inv.role})</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeInvite(inv.id)}
                  className="text-red-400 hover:underline cursor-pointer"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Role Permissions Reference */}
      <div className="bg-[#151515] border border-white/10 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Shield className="w-4 h-4 text-[#119447]" />
          <span>Role Permissions Matrix</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10 space-y-1">
            <p className="font-semibold text-[#F5BD12]">Super Admin</p>
            <p className="text-[#A5A5A5]">
              Full CRM access, pricing & settings, staff removal, audit controls.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10 space-y-1">
            <p className="font-semibold text-white">Manager</p>
            <p className="text-[#A5A5A5]">
              Bookings, staff invites, services/gallery editing, reports, and invoicing.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10 space-y-1">
            <p className="font-semibold text-white">Sales Executive</p>
            <p className="text-[#A5A5A5]">
              Leads pipeline, customer profiles, quotations, invoices, and appointments.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#080808] border border-white/10 space-y-1">
            <p className="font-semibold text-white">Detailing Technician</p>
            <p className="text-[#A5A5A5]">
              Bay calendar, job status updates, internal notes, gallery & inventory usage.
            </p>
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      <AnimatePresence>
        {inviteOpen && (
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
              onSubmit={handleSendInvite}
              className="max-w-md w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                Authorize Staff Account
              </h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Full Name *</label>
              <input
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Google Account Email *</label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="staff@example.com"
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Assigned Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Authorizing...' : 'Create Invite'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Staff Modal */}
      <AnimatePresence>
        {editingStaff && (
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
              onSubmit={handleSaveStaff}
              className="max-w-lg w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                Edit Staff Member
              </h2>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Name</label>
                <input
                  required
                  disabled={!isManagerOrAdmin}
                  value={editingStaff.name}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Phone</label>
                <input
                  value={editingStaff.phone || ''}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Role</label>
                <select
                  disabled={!isManagerOrAdmin}
                  value={editingStaff.role}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, role: e.target.value as StaffRole })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                >
                  {STAFF_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Status</label>
                <select
                  disabled={!isManagerOrAdmin}
                  value={editingStaff.status}
                  onChange={(e) =>
                    setEditingStaff({
                      ...editingStaff,
                      status: e.target.value as 'Active' | 'Inactive',
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white disabled:opacity-60"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Working Hours</label>
                <input
                  required
                  value={editingStaff.workingHours}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, workingHours: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Specialization</label>
                <input
                  value={editingStaff.specialization || ''}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, specialization: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Member'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const InventoryModule: React.FC = () => {
  const { settings, staffRole } = useStudio();
  const { inventory, refreshAll, logActivity, deleteRecord } = useCrmData();
  const [editing, setEditing] = useState<Partial<InventoryItem> | null>(null);
  const [saving, setSaving] = useState(false);

  const canDelete = staffRole === 'Super Admin' || staffRole === 'Manager';
  const lowStockCount = inventory.filter((i) => i.quantity <= i.minStockLevel).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const payload = {
        name: (editing.name || '').trim().slice(0, 120),
        category: (editing.category || 'Ceramic Coatings').trim().slice(0, 60),
        supplier: (editing.supplier || 'Studio Supplier').trim().slice(0, 100),
        quantity: Math.max(0, Number(editing.quantity) || 0),
        unit: (editing.unit || 'units').trim().slice(0, 30),
        minStockLevel: Math.max(0, Number(editing.minStockLevel) || 0),
        purchasePrice: Math.max(0, Number(editing.purchasePrice) || 0),
        notes: (editing.notes || '').trim().slice(0, 500),
      };

      if (editing.id) {
        await updateDoc(doc(db, 'inventory', editing.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        await logActivity('Updated Stock', 'Inventory', payload.name, editing.id);
      } else {
        const ref = await addDoc(collection(db, 'inventory'), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Added Inventory Item', 'Inventory', payload.name, ref.id);
      }
      setEditing(null);
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'inventory');
    } finally {
      setSaving(false);
    }
  };

  const adjustQuantity = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, item.quantity + delta);
    try {
      await updateDoc(doc(db, 'inventory', item.id), {
        quantity: nextQty,
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        delta > 0 ? 'Restocked' : 'Consumed Stock',
        'Inventory',
        `${item.name} -> ${nextQty} ${item.unit}`,
        item.id
      );
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `inventory/${item.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Detailing Inventory</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Track ceramic coatings, PPF rolls, polishing compounds, microfibers, and low-stock
            thresholds.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setEditing({
              name: '',
              category: 'Ceramic Coatings',
              supplier: '',
              quantity: 5,
              unit: 'bottles',
              minStockLevel: 3,
              purchasePrice: 0,
              notes: '',
            })
          }
          className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Stock Item
        </button>
      </div>

      {lowStockCount > 0 && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-3 text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>
            {lowStockCount} inventory item{lowStockCount > 1 ? 's are' : ' is'} at or below minimum
            stock threshold.
          </span>
        </div>
      )}

      <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A5A5A5]">
                <th className="py-3.5 px-4 font-medium">Product</th>
                <th className="py-3.5 px-4 font-medium">Category & Supplier</th>
                <th className="py-3.5 px-4 font-medium text-right">Stock</th>
                <th className="py-3.5 px-4 font-medium text-right">Unit Cost</th>
                <th className="py-3.5 px-4 font-medium text-right">Adjust & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {inventory.map((item) => {
                const isLow = item.quantity <= item.minStockLevel;
                return (
                  <tr key={item.id} className="hover:bg-white/[0.04] transition-colors duration-150">
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{item.name}</p>
                      {isLow && (
                        <p className="text-[11px] text-red-400 font-medium">
                          Low Stock (Min {item.minStockLevel})
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs text-[#D4D4D4]">{item.category}</p>
                      <p className="text-xs text-[#A5A5A5]">{item.supplier}</p>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        isLow ? 'text-red-400 font-semibold' : 'text-white'
                      }`}
                    >
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A5A5A5]">
                      {formatCurrency(item.purchasePrice, settings.currencySymbol)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item, -1)}
                        className="px-2 py-1 rounded bg-[#080808] border border-white/15 text-xs text-white hover:border-[#F5BD12] cursor-pointer"
                      >
                        -1 Use
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item, 1)}
                        className="px-2 py-1 rounded bg-[#080808] border border-white/15 text-xs text-[#119447] hover:border-[#119447] cursor-pointer"
                      >
                        +1 Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        className="text-xs text-white hover:text-[#F5BD12] px-1 cursor-pointer"
                      >
                        Edit
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteRecord('inventory', item.id)}
                          className="text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {inventory.length === 0 && (
            <div className="p-10 text-center text-sm text-[#A5A5A5] flex flex-col items-center gap-2">
              <Package className="w-6 h-6" />
              <span>No inventory items recorded yet.</span>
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
              onSubmit={handleSave}
              className="max-w-lg w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                {editing.id ? 'Edit Inventory Item' : 'Add Inventory Item'}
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
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A5A5A5] mb-1">Product Name *</label>
                <input
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Category *</label>
                <input
                  required
                  value={editing.category || ''}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Supplier *</label>
                <input
                  required
                  value={editing.supplier || ''}
                  onChange={(e) => setEditing({ ...editing, supplier: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Quantity *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editing.quantity ?? 0}
                  onChange={(e) => setEditing({ ...editing, quantity: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Unit *</label>
                <input
                  required
                  value={editing.unit || ''}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  placeholder="bottles, rolls, liters"
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Min Alert Level</label>
                <input
                  type="number"
                  min={0}
                  value={editing.minStockLevel ?? 3}
                  onChange={(e) =>
                    setEditing({ ...editing, minStockLevel: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5A5] mb-1">Purchase Price</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.purchasePrice ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, purchasePrice: Number(e.target.value) })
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
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const ReportsModule: React.FC = () => {
  const { settings } = useStudio();
  const { customers, leads, appointments, invoices, staffList } = useCrmData();
  const [period, setPeriod] = useState<'Daily' | 'Weekly' | 'Monthly' | 'Yearly'>('Monthly');

  const cutoffDate = useMemo(() => {
    const now = new Date();
    const d = new Date(now);
    if (period === 'Daily') d.setDate(now.getDate() - 1);
    else if (period === 'Weekly') d.setDate(now.getDate() - 7);
    else if (period === 'Monthly') d.setMonth(now.getMonth() - 1);
    else d.setFullYear(now.getFullYear() - 1);
    return d.toISOString().slice(0, 10);
  }, [period]);

  const filteredAppointments = useMemo(
    () => appointments.filter((a) => !a.appointmentDate || a.appointmentDate >= cutoffDate),
    [appointments, cutoffDate]
  );

  const revenueCollected = useMemo(
    () => invoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0),
    [invoices]
  );
  const outstandingTotal = useMemo(
    () => invoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0),
    [invoices]
  );
  const repeatCustomers = useMemo(
    () => customers.filter((c) => c.totalBookings > 1).length,
    [customers]
  );
  const convertedLeads = useMemo(
    () => leads.filter((l) => l.stage === 'Converted').length,
    [leads]
  );
  const conversionRate =
    leads.length > 0 ? Math.round((convertedLeads / leads.length) * 100) : 0;
  const cancelledRate =
    filteredAppointments.length > 0
      ? Math.round(
          (filteredAppointments.filter((a) => a.status === 'Cancelled').length /
            filteredAppointments.length) *
            100
        )
      : 0;

  const serviceRevenue = useMemo(() => {
    const map: Record<string, { count: number; est: number }> = {};
    for (const a of filteredAppointments) {
      if (!map[a.serviceName]) map[a.serviceName] = { count: 0, est: 0 };
      map[a.serviceName].count += 1;
      map[a.serviceName].est += a.estimatedAmount || 0;
    }
    return Object.entries(map).sort((a, b) => b[1].count - a[1].count);
  }, [filteredAppointments]);

  const maxSvc = Math.max(...serviceRevenue.map((s) => s[1].count), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Analytics & Reports</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Financial performance, service popularity, lead conversion, and staff throughput.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-[#151515] border border-white/10 rounded-lg">
            {(['Daily', 'Weekly', 'Monthly', 'Yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`relative px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  period === p ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
                }`}
              >
                {period === p && (
                  <motion.span
                    layoutId="reports-period-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-[#F5BD12]"
                  />
                )}
                <span className="relative z-10">{p}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `carspaa-report-${period.toLowerCase()}.csv`,
                ['Service', 'Bookings', 'Estimated Value'],
                serviceRevenue.map(([name, info]) => [name, info.count, info.est])
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#151515] border border-white/15 text-xs text-white hover:bg-white/5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-gold-glow inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print PDF
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-[#A5A5A5]">Collected Revenue</p>
          <p className="font-mono text-2xl font-semibold text-[#119447] tabular-nums mt-1">
            {formatCurrency(revenueCollected, settings.currencySymbol)}
          </p>
        </div>
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-[#A5A5A5]">Outstanding Receivables</p>
          <p className="font-mono text-2xl font-semibold text-[#F5BD12] tabular-nums mt-1">
            {formatCurrency(outstandingTotal, settings.currencySymbol)}
          </p>
        </div>
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-[#A5A5A5]">Repeat vs New Clients</p>
          <p className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
            {repeatCustomers} / {Math.max(0, customers.length - repeatCustomers)}
          </p>
        </div>
        <div className="bg-[#151515] border border-white/10 rounded-xl p-5">
          <p className="text-xs text-[#A5A5A5]">Conversion / Cancel Rate</p>
          <p className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
            {conversionRate}% / {cancelledRate}%
          </p>
        </div>
      </div>

      {/* Popular Services + Staff Completion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            Most Popular Services ({period})
          </h2>
          {serviceRevenue.length === 0 ? (
            <p className="text-sm text-[#A5A5A5]">No bookings within selected timeframe.</p>
          ) : (
            <div className="space-y-3">
              {serviceRevenue.map(([svc, info], idx) => {
                const pct = Math.round((info.count / maxSvc) * 100);
                return (
                  <div key={svc} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-white">{svc}</span>
                      <span className="font-mono text-[#F5BD12] tabular-nums">
                        {info.count} jobs
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#080808] overflow-hidden">
                      <motion.div
                        key={`${period}-${svc}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: 0.65,
                          delay: idx * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{ width: `${pct}%`, transformOrigin: 'left' }}
                        className="h-full rounded-full bg-gradient-to-r from-[#119447] to-[#1ab65b]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            Staff Service Throughput
          </h2>
          <div className="divide-y divide-white/10 text-sm">
            {staffList.map((st) => {
              const completed = appointments.filter(
                (a) => a.assignedStaffId === st.id && a.status === 'Completed'
              ).length;
              const active = appointments.filter(
                (a) =>
                  a.assignedStaffId === st.id &&
                  ['Confirmed', 'In Progress'].includes(a.status)
              ).length;
              return (
                <div key={st.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-white">{st.name}</p>
                    <p className="text-xs text-[#A5A5A5]">{st.role}</p>
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums">
                    <p className="text-[#119447]">{completed + st.completedJobs} completed</p>
                    <p className="text-[#F5BD12]">{active} active</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const NotificationsModule: React.FC = () => {
  const { settings } = useStudio();
  const { computedReminders, markNotificationRead, createNotification } = useCrmData();
  const [typeFilter, setTypeFilter] = useState<'All' | CrmNotification['type']>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newType, setNewType] = useState<CrmNotification['type']>('Follow-up');
  const [newPriority, setNewPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (typeFilter === 'All') return computedReminders;
    return computedReminders.filter((n) => n.type === typeFilter);
  }, [computedReminders, typeFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createNotification({
        type: newType,
        title: newTitle.trim().slice(0, 140),
        message: newMessage.trim().slice(0, 400),
        read: false,
        priority: newPriority,
      });
      setModalOpen(false);
      setNewTitle('');
      setNewMessage('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Automated Reminders & Alerts
          </h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Live triggers for upcoming appointments, pending quotes, overdue invoices, low stock,
            and client birthdays.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-gold-glow inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Custom Reminder
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#151515] border border-white/10 rounded-lg w-fit">
        {(['All', ...NOTIF_TYPES] as const).map((tp) => (
          <button
            key={tp}
            type="button"
            onClick={() => setTypeFilter(tp)}
            className={`relative px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              typeFilter === tp ? 'text-[#080808]' : 'text-[#A5A5A5] hover:text-white'
            }`}
          >
            {typeFilter === tp && (
              <motion.span
                layoutId="notif-filter-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-md bg-[#F5BD12]"
              />
            )}
            <span className="relative z-10">{tp}</span>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        <AnimatePresence initial={false}>
        {filtered.map((n, idx) => {
          const isAuto = n.id.startsWith('auto-');
          return (
            <motion.div
              key={n.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: n.read ? 0.6 : 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.2), ease: [0.22, 1, 0.36, 1] }}
              className={`bg-[#151515] border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                n.read ? 'border-white/5' : 'border-white/15 hover:border-[#F5BD12]/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      n.priority === 'High'
                        ? 'text-red-400'
                        : n.priority === 'Medium'
                          ? 'text-[#F5BD12]'
                          : 'text-[#119447]'
                    }`}
                  >
                    {n.type} · {n.priority}
                  </span>
                  {n.dueDate && <span className="font-mono text-[#A5A5A5]">{n.dueDate}</span>}
                </div>
                <p className="font-display text-sm font-semibold text-white">{n.title}</p>
                <p className="text-xs text-[#A5A5A5]">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={buildWhatsAppUrl(
                    settings.whatsappNumber || settings.phone,
                    `${n.title}: ${n.message}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#119447]/20 text-[#119447] text-xs font-medium hover:bg-[#119447] hover:text-white"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                {!isAuto && !n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 text-xs text-white hover:border-[#F5BD12] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
        </AnimatePresence>

        {filtered.length === 0 && (
          <div className="bg-[#151515] border border-white/10 rounded-xl p-10 text-center text-sm text-[#A5A5A5] flex flex-col items-center gap-2">
            <Bell className="w-6 h-6" />
            <span>No active notifications or reminders in this category.</span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {modalOpen && (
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
              onSubmit={handleCreate}
              className="max-w-md w-full bg-[#151515] border border-white/15 rounded-xl p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">New Reminder</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#A5A5A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as CrmNotification['type'])}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              >
                {NOTIF_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'High' | 'Medium' | 'Low')}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Title *</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Message *</label>
              <textarea
                required
                rows={3}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-white/15 text-xs text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-gold-glow px-5 py-2 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Create Reminder'}
              </button>
            </div>
          </motion.form>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const SettingsModule: React.FC = () => {
  const { settings, refreshPublicCatalog } = useStudio();
  const { adminConfig, saveAdminConfig, logActivity } = useCrmData();

  const [studioForm, setStudioForm] = useState<StudioSettings>(settings);
  const [configForm, setConfigForm] = useState<AdminConfig>(adminConfig);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setStudioForm(settings);
  }, [settings]);

  useEffect(() => {
    setConfigForm(adminConfig);
  }, [adminConfig]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);

    try {
      const cleanStudio: StudioSettings = {
        businessName: studioForm.businessName.trim().slice(0, 100) || 'CARSPAA STUDIO',
        tagline: studioForm.tagline.trim().slice(0, 160) || 'Purity In Every Polish',
        phone: studioForm.phone.trim().slice(0, 40) || '[Configure Studio Phone]',
        whatsappNumber: (studioForm.whatsappNumber || '').trim().slice(0, 30),
        email: studioForm.email.trim().slice(0, 120) || '[Configure Studio Email]',
        address: studioForm.address.trim().slice(0, 240) || '[Configure Studio Address]',
        cityRegion: (studioForm.cityRegion || '').trim().slice(0, 100),
        lat: Number(studioForm.lat) || 30.7333,
        lng: Number(studioForm.lng) || 76.7794,
        openingHours: studioForm.openingHours.trim().slice(0, 200) || 'Mon–Sun 09:00 AM – 08:00 PM',
        taxRate: Math.min(50, Math.max(0, Number(studioForm.taxRate) || 0)),
        currencySymbol: studioForm.currencySymbol.trim().slice(0, 10) || '₹',
        instagramHandle: (studioForm.instagramHandle || '').trim().slice(0, 80),
        instagramUrl: (studioForm.instagramUrl || '').trim().slice(0, 200),
        facebookPageName: (studioForm.facebookPageName || '').trim().slice(0, 120),
        facebookUrl: (studioForm.facebookUrl || '').trim().slice(0, 200),
        youtubeHandle: (studioForm.youtubeHandle || '').trim().slice(0, 80),
        youtubeUrl: (studioForm.youtubeUrl || '').trim().slice(0, 200),
        heroHeadline: (studioForm.heroHeadline || '').trim().slice(0, 140),
        heroSubheading: (studioForm.heroSubheading || '').trim().slice(0, 240),
        aboutStory: (studioForm.aboutStory || '').trim().slice(0, 2000),
        philosophy: (studioForm.philosophy || '').trim().slice(0, 1500),
      };

      await setDoc(doc(db, 'settings', 'studio'), {
        ...cleanStudio,
        updatedAt: serverTimestamp(),
      });

      const cleanConfig: AdminConfig = {
        workingDays: configForm.workingDays.slice(0, 7),
        openTime: configForm.openTime.slice(0, 10),
        closeTime: configForm.closeTime.slice(0, 10),
        slotDurationMinutes: Math.min(480, Math.max(15, Number(configForm.slotDurationMinutes) || 60)),
        maxBaysPerSlot: Math.min(20, Math.max(1, Number(configForm.maxBaysPerSlot) || 2)),
        autoReminders: Boolean(configForm.autoReminders),
        whatsappBusinessEnabled: Boolean(configForm.whatsappBusinessEnabled),
        smtpHost: (configForm.smtpHost || '').trim().slice(0, 120),
        smtpPort: (configForm.smtpPort || '587').trim().slice(0, 10),
        smtpSenderEmail: (configForm.smtpSenderEmail || '').trim().slice(0, 120),
        lowStockAlertDefault: Math.max(0, Number(configForm.lowStockAlertDefault) || 5),
        demoSeeded: Boolean(configForm.demoSeeded),
      };

      await saveAdminConfig(cleanConfig);
      await logActivity('Updated Studio Settings', 'Settings', cleanStudio.businessName);
      await refreshPublicCatalog();
      setSavedNotice('Studio profile, public map coordinates, and CRM configuration saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/studio');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Studio & CRM Settings</h1>
          <p className="text-xs text-[#A5A5A5] mt-0.5">
            Configure authentic contact details, studio map coordinates, tax rates, opening hours,
            and booking slots.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-gold-glow px-5 py-2.5 rounded-lg bg-[#F5BD12] text-[#080808] text-xs font-semibold hover:bg-[#e5ae0b] cursor-pointer"
        >
          {saving ? 'Saving Settings...' : 'Save All Settings'}
        </button>
      </div>

      <AnimatePresence>
        {savedNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3.5 rounded-lg bg-[#119447]/15 border border-[#119447]/40 text-xs text-white"
          >
            {savedNotice}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Public Business Profile */}
        <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            Public Contact & Location
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Business Name</label>
              <input
                required
                value={studioForm.businessName}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, businessName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Tagline</label>
              <input
                required
                value={studioForm.tagline}
                onChange={(e) => setStudioForm({ ...studioForm, tagline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Phone Number</label>
              <input
                required
                value={studioForm.phone}
                onChange={(e) => setStudioForm({ ...studioForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">WhatsApp Number</label>
              <input
                value={studioForm.whatsappNumber}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, whatsappNumber: e.target.value })
                }
                placeholder="Include country code"
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Studio Email</label>
              <input
                required
                value={studioForm.email}
                onChange={(e) => setStudioForm({ ...studioForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Opening Hours</label>
              <input
                required
                value={studioForm.openingHours}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, openingHours: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#A5A5A5] mb-1">Studio Street Address</label>
              <input
                required
                value={studioForm.address}
                onChange={(e) => setStudioForm({ ...studioForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Google Maps Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={studioForm.lat}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, lat: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Google Maps Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={studioForm.lng}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, lng: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Instagram Handle</label>
              <input
                value={studioForm.instagramHandle}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, instagramHandle: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Instagram URL</label>
              <input
                value={studioForm.instagramUrl}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, instagramUrl: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Facebook Page Name</label>
              <input
                value={studioForm.facebookPageName || ''}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, facebookPageName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Facebook Page URL</label>
              <input
                value={studioForm.facebookUrl}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, facebookUrl: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">YouTube Handle</label>
              <input
                value={studioForm.youtubeHandle || ''}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, youtubeHandle: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">YouTube Channel URL</label>
              <input
                value={studioForm.youtubeUrl || ''}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, youtubeUrl: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* Billing, Slots & CRM Rules */}
        <div className="bg-[#151515] border border-white/10 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            Billing, Bays & Notifications
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Currency Symbol</label>
              <input
                required
                value={studioForm.currencySymbol}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, currencySymbol: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Default Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.1"
                value={studioForm.taxRate}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, taxRate: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Bay Open Time</label>
              <input
                value={configForm.openTime}
                onChange={(e) => setConfigForm({ ...configForm, openTime: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Bay Close Time</label>
              <input
                value={configForm.closeTime}
                onChange={(e) => setConfigForm({ ...configForm, closeTime: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">
                Slot Duration (Minutes)
              </label>
              <input
                type="number"
                min={15}
                max={480}
                value={configForm.slotDurationMinutes}
                onChange={(e) =>
                  setConfigForm({
                    ...configForm,
                    slotDurationMinutes: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5A5] mb-1">Active Detailing Bays</label>
              <input
                type="number"
                min={1}
                max={20}
                value={configForm.maxBaysPerSlot}
                onChange={(e) =>
                  setConfigForm({ ...configForm, maxBaysPerSlot: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white font-mono"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-3 pt-1">
              <input
                id="cfg-auto"
                type="checkbox"
                checked={configForm.autoReminders}
                onChange={(e) =>
                  setConfigForm({ ...configForm, autoReminders: e.target.checked })
                }
                className="w-4 h-4 accent-[#119447]"
              />
              <label htmlFor="cfg-auto" className="text-xs text-white">
                Enable automated CRM alerts for upcoming bays, overdue invoices & low stock
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#A5A5A5] mb-1">Hero Headline</label>
              <input
                value={studioForm.heroHeadline}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, heroHeadline: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#A5A5A5] mb-1">About Story</label>
              <textarea
                rows={3}
                value={studioForm.aboutStory}
                onChange={(e) =>
                  setStudioForm({ ...studioForm, aboutStory: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#080808] border border-white/15 text-sm text-white"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
