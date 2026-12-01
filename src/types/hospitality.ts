export type UserRole = 'guest' | 'staff' | 'property_admin' | 'org_owner' | 'super_admin';
export type SupportedLanguage = 'en' | 'fr' | 'es' | 'ja' | 'ar';
export type PropertyType = 'hotel' | 'resort' | 'event_venue';
export type RoomStatus = 'available' | 'reserved' | 'occupied' | 'cleaning' | 'maintenance' | 'out_of_service';
export type HousekeepingStatus = 'clean' | 'dirty' | 'inspecting';
export type ReservationStatus = 'pending' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';
export type PaymentStatus = 'unpaid' | 'demo_paid' | 'paid' | 'refunded';
export type ServiceCategory = 'housekeeping' | 'room_service' | 'maintenance' | 'spa' | 'transport' | 'concierge' | 'amenity';
export type DepartmentName =
  | 'Reception'
  | 'Housekeeping'
  | 'Restaurant'
  | 'Kitchen'
  | 'Security'
  | 'Maintenance'
  | 'Event Management'
  | 'Administration';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 120,
  ORG_NAME_MAX: 140,
  EMAIL_MAX: 180,
  PHONE_MAX: 32,
  CITY_MAX: 80,
  DESCRIPTION_MAX: 1000,
  NOTES_MAX: 600,
  TITLE_MAX: 160,
  ITEMS_SUMMARY_MAX: 500,
} as const;

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export interface UserAccount {
  id: string;
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  country?: string;
  preferredLanguage: SupportedLanguage;
  role: UserRole;
  activeOrgId?: string;
  digitalGuestId?: string;
  consentAnalytics?: boolean;
  consentMarketing?: boolean;
  consentBiometricOptIn?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Organisation {
  id: string;
  name: string;
  country: string;
  currency: string;
  ownerId: string;
  ownerEmail: string;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Property {
  id: string;
  orgId: string;
  ownerId: string;
  name: string;
  type: PropertyType;
  city: string;
  country: string;
  address?: string;
  description?: string;
  imageUrl?: string;
  operatingHours?: string;
  policies?: string;
  rating?: number;
  baseRate?: number;
  currency?: string;
  amenities?: string[];
  status: 'active' | 'maintenance';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Room {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  roomNumber: string;
  floor?: number;
  category: string;
  ratePerNight: number;
  currency: string;
  capacity?: number;
  status: RoomStatus;
  housekeepingStatus: HousekeepingStatus;
  currentGuestName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reservation {
  id: string;
  orgId: string;
  ownerId: string;
  userId: string;
  propertyId: string;
  propertyName: string;
  roomId?: string;
  roomNumber?: string;
  roomCategory: string;
  bookingRef: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  checkInDate: string;
  checkOutDate: string;
  guestsCount: number;
  totalAmount: number;
  currency: string;
  status: ReservationStatus;
  checkInMethod?: string;
  qrToken: string;
  specialRequests?: string;
  paymentStatus: PaymentStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HospitalityEvent {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  venueName: string;
  title: string;
  category: string;
  date: string;
  startTime?: string;
  endTime?: string;
  capacity: number;
  registeredCount: number;
  attendedCount: number;
  ticketPrice: number;
  currency: string;
  imageUrl?: string;
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventTicket {
  id: string;
  orgId: string;
  ownerId: string;
  eventId: string;
  eventTitle: string;
  propertyId: string;
  userId: string;
  attendeeName: string;
  attendeeEmail: string;
  tier: 'standard' | 'vip' | 'executive';
  qrCode: string;
  checkedIn: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceRequest {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  userId: string;
  guestName: string;
  roomNumber: string;
  category: ServiceCategory;
  title: string;
  notes?: string;
  priority: 'standard' | 'urgent' | 'vip';
  status: 'pending' | 'assigned' | 'in_progress' | 'completed';
  assignedStaffName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiningOrder {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  userId: string;
  guestName: string;
  orderType: 'room_service' | 'table_reservation';
  roomOrTable: string;
  itemsSummary: string;
  totalAmount: number;
  currency: string;
  dietaryNotes?: string;
  status: 'pending' | 'preparing' | 'served' | 'completed' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMember {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  fullName: string;
  email: string;
  department: DepartmentName;
  designation: string;
  shift: string;
  attendanceStatus: 'on_duty' | 'off_duty' | 'on_leave';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffTask {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  department: string;
  title: string;
  assigneeName: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'done';
  dueDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Invoice {
  id: string;
  orgId: string;
  ownerId: string;
  propertyId: string;
  reservationId?: string;
  userId: string;
  guestName: string;
  invoiceNumber: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  paymentMode: 'demonstration' | 'provider_pending';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  orgId?: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}
