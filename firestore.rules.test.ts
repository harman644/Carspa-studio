/**
 * Security Rules Specification Verification Matrix for CarsPaa Studio
 * Maps each of the 12 adversarial "Dirty Dozen" payloads in security_spec.md
 * to the corresponding Firestore rule gate that enforces PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcingRuleGate: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Unauthenticated Customer Scrape',
    collection: 'customers',
    operation: 'list',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'allow read: if isStaff();',
  },
  {
    id: 'DD-02',
    title: 'Unauthenticated Appointment PII Read',
    collection: 'appointments',
    operation: 'get',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'allow read: if isStaff();',
  },
  {
    id: 'DD-03',
    title: 'Self-Assigned Super Admin Escalation',
    collection: 'staff',
    operation: 'create',
    payload: { role: 'Super Admin', status: 'Active' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'isManagerOrAdmin() || isValidStaffInviteClaim(staffId)',
  },
  {
    id: 'DD-04',
    title: 'Unverified Email Admin Spoof',
    collection: 'settings',
    operation: 'update',
    payload: { businessName: 'Hijacked Studio' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'request.auth.token.email_verified == true',
  },
  {
    id: 'DD-05',
    title: 'Shadow Field Injection on Public Booking',
    collection: 'appointments',
    operation: 'create',
    payload: { status: 'Confirmed', isPaid: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'isValidAppointment(incoming()) && incoming().status == "New"',
  },
  {
    id: 'DD-06',
    title: 'Shadow Field Injection on Public Lead',
    collection: 'leads',
    operation: 'create',
    payload: { stage: 'Converted', assignedStaffId: 'staff_1' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'isValidLead(incoming()) && incoming().stage == "New Lead"',
  },
  {
    id: 'DD-07',
    title: 'Orphaned Availability Slot',
    collection: 'availability',
    operation: 'create',
    payload: { date: '2026-12-20', timeSlot: '10:00 AM', appointmentId: 'missing_id' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'existsAfter(/databases/$(database)/documents/appointments/$(incoming().appointmentId))',
  },
  {
    id: 'DD-08',
    title: 'ID Poisoning Attack',
    collection: 'leads',
    operation: 'create',
    payload: { id: 'a'.repeat(200) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'isValidId(leadId)',
  },
  {
    id: 'DD-09',
    title: 'Oversized String Resource Exhaustion',
    collection: 'customers',
    operation: 'create',
    payload: { notes: 'x'.repeat(50000) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'data.notes.size() <= 1500',
  },
  {
    id: 'DD-10',
    title: 'Unbounded Array Injection',
    collection: 'services',
    operation: 'update',
    payload: { benefits: new Array(50).fill('item') },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'data.benefits.size() <= 10',
  },
  {
    id: 'DD-11',
    title: 'Technician Privilege Escalation on Invoices',
    collection: 'invoices',
    operation: 'delete',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'allow delete: if isManagerOrAdmin();',
  },
  {
    id: 'DD-12',
    title: 'Timestamp Spoofing',
    collection: 'customers',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingRuleGate: 'incoming().createdAt == request.time',
  },
];
