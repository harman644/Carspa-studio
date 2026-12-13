export type StaffRole =
  | 'Super Admin'
  | 'Manager'
  | 'Sales Executive'
  | 'Detailing Technician';

export type BookingStatus =
  | 'New'
  | 'Confirmed'
  | 'Pending'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export type LeadSource =
  | 'Website'
  | 'Instagram'
  | 'Facebook'
  | 'WhatsApp'
  | 'Phone call'
  | 'Walk-in'
  | 'Referral';

export type LeadStage =
  | 'New Lead'
  | 'Contacted'
  | 'Interested'
  | 'Quotation Sent'
  | 'Follow-up'
  | 'Converted'
  | 'Lost';

export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue';

export type QuotationStatus = 'Draft' | 'Sent' | 'Accepted' | 'Expired' | 'Converted';

export type GalleryCategory =
  | 'Before & After'
  | 'Ceramic Coating'
  | 'PPF Installations'
  | 'Paint Correction'
  | 'Interior Detailing'
  | 'Customer Vehicles';

export interface StudioSettings {
  businessName: string;
  tagline: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  cityRegion: string;
  lat: number;
  lng: number;
  openingHours: string;
  taxRate: number;
  currencySymbol: string;
  instagramHandle: string;
  instagramUrl: string;
  facebookPageName: string;
  facebookUrl: string;
  youtubeHandle: string;
  youtubeUrl: string;
  heroHeadline: string;
  heroSubheading: string;
  aboutStory: string;
  philosophy: string;
  updatedAt?: unknown;
}

export interface AdminConfig {
  workingDays: string[];
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
  maxBaysPerSlot: number;
  autoReminders: boolean;
  whatsappBusinessEnabled: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpSenderEmail: string;
  lowStockAlertDefault: number;
  demoSeeded?: boolean;
  updatedAt?: unknown;
}

export interface ServicePackage {
  id: string;
  name: string;
  description: string;
  price: number; // 0 means Quote on Request (configurable in CRM)
  duration: string;
  warranty?: string;
  highlights: string[];
}

export interface ServiceFaq {
  question: string;
  answer: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  tagline: string;
  description: string;
  duration: string;
  imageKey: string;
  benefits: string[];
  features: string[];
  packages: ServicePackage[];
  faqs: ServiceFaq[];
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: GalleryCategory;
  vehicleName: string;
  description?: string;
  imageUrl: string;
  beforeImageUrl?: string;
  isBeforeAfter: boolean;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: StaffRole;
  status: 'Active' | 'Inactive';
  workingHours: string;
  specialization?: string;
  completedJobs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  customerCode: string;
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  lat?: number;
  lng?: number;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleReg?: string;
  notes?: string;
  birthday?: string;
  totalBookings: number;
  totalSpending: number;
  lastServiceDate?: string;
  lifetimeValue: number;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeadCommEntry {
  date: string;
  channel: string;
  summary: string;
  author: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  vehicleInfo?: string;
  serviceInterest?: string;
  source: LeadSource;
  stage: LeadStage;
  assignedStaffId?: string;
  assignedStaffName?: string;
  followUpDate?: string;
  notes?: string;
  communicationLog: LeadCommEntry[];
  convertedCustomerId?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  bookingCode: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  customerLat?: number;
  customerLng?: number;
  serviceId?: string;
  serviceName: string;
  packageName?: string;
  vehicleType: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleReg?: string;
  appointmentDate: string;
  timeSlot: string;
  durationMinutes: number;
  status: BookingStatus;
  assignedStaffId?: string;
  assignedStaffName?: string;
  requirements?: string;
  internalNotes?: string;
  estimatedAmount?: number;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AvailabilitySlot {
  id: string;
  date: string;
  timeSlot: string;
  appointmentId: string;
  status: 'Booked' | 'Blocked';
  createdAt?: unknown;
}

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  vehicleInfo: string;
  items: LineItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  status: QuotationStatus;
  validUntil?: string;
  notes?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  method: 'Cash' | 'Card' | 'Bank Transfer' | 'UPI' | 'Online';
  date: string;
  reference?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  quotationId?: string;
  appointmentId?: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  vehicleInfo: string;
  items: LineItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
  payments: PaymentRecord[];
  dueDate?: string;
  notes?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  supplier: string;
  quantity: number;
  unit: string;
  minStockLevel: number;
  purchasePrice: number;
  notes?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CrmNotification {
  id: string;
  type:
    | 'Appointment'
    | 'Quotation'
    | 'Follow-up'
    | 'Payment'
    | 'Completion'
    | 'Repeat Service'
    | 'Birthday'
    | 'Inventory';
  title: string;
  message: string;
  relatedId?: string;
  dueDate?: string;
  read: boolean;
  priority: 'High' | 'Medium' | 'Low';
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt?: unknown;
}

export type CrmTab =
  | 'overview'
  | 'data'
  | 'customers'
  | 'leads'
  | 'appointments'
  | 'calendar'
  | 'services'
  | 'quotations'
  | 'invoices'
  | 'payments'
  | 'staff'
  | 'inventory'
  | 'reports'
  | 'notifications'
  | 'settings';
