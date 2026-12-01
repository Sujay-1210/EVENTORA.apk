import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GENERATED_IMAGES } from '../data/catalog';
import {
  BLUEPRINT_LIMITS,
  clampStr,
  type DiningOrder,
  type EventTicket,
  type HospitalityEvent,
  type Invoice,
  type NotificationItem,
  type Organisation,
  type Property,
  type Reservation,
  type Room,
  type RoomStatus,
  type HousekeepingStatus,
  type ServiceCategory,
  type ServiceRequest,
  type StaffMember,
  type StaffTask,
  type SupportedLanguage,
  type UserAccount,
} from '../types/hospitality';

const ADMIN_EMAIL = 'isalpha2010@gmail.com';

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  return email?.toLowerCase() === ADMIN_EMAIL;
}

export async function ensureUserAccount(user: User, preferredLanguage: SupportedLanguage = 'en'): Promise<UserAccount> {
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as Omit<UserAccount, 'id'>;
      return { id: snap.id, ...data };
    }

    const isAdminUser = isBootstrappedAdminEmail(user.email) && user.emailVerified;
    const guestId = `GST-${user.uid.slice(0, 6).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;

    const newAccount = {
      uid: user.uid,
      fullName: clampStr(user.displayName || user.email?.split('@')[0] || 'Distinguished Guest', BLUEPRINT_LIMITS.NAME_MAX),
      email: clampStr(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: '',
      country: 'International',
      preferredLanguage,
      role: isAdminUser ? 'super_admin' : 'guest',
      digitalGuestId: guestId,
      consentAnalytics: true,
      consentMarketing: false,
      consentBiometricOptIn: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newAccount);
    await writeAuditLog(user, 'USER_REGISTERED', 'users', user.uid);
    return {
      id: user.uid,
      ...newAccount,
      role: isAdminUser ? 'super_admin' : 'guest',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'country' | 'preferredLanguage' | 'activeOrgId' | 'consentAnalytics' | 'consentMarketing' | 'consentBiometricOptIn'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.fullName !== undefined) payload.fullName = clampStr(updates.fullName, BLUEPRINT_LIMITS.NAME_MAX);
    if (updates.phone !== undefined) payload.phone = clampStr(updates.phone, BLUEPRINT_LIMITS.PHONE_MAX);
    if (updates.country !== undefined) payload.country = clampStr(updates.country, 64);
    if (updates.preferredLanguage !== undefined) payload.preferredLanguage = updates.preferredLanguage;
    if (updates.activeOrgId !== undefined) payload.activeOrgId = clampStr(updates.activeOrgId, BLUEPRINT_LIMITS.ID_MAX);
    if (updates.consentAnalytics !== undefined) payload.consentAnalytics = Boolean(updates.consentAnalytics);
    if (updates.consentMarketing !== undefined) payload.consentMarketing = Boolean(updates.consentMarketing);
    if (updates.consentBiometricOptIn !== undefined) payload.consentBiometricOptIn = Boolean(updates.consentBiometricOptIn);

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function writeAuditLog(
  user: User,
  action: string,
  entityType: string,
  entityId: string,
  orgId?: string
): Promise<void> {
  try {
    const logId = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: user.uid,
      actorEmail: clampStr(user.email || 'unknown@eventora.io', BLUEPRINT_LIMITS.EMAIL_MAX),
      action: clampStr(action, 80),
      entityType: clampStr(entityType, 60),
      entityId: clampStr(entityId, 128),
      ...(orgId ? { orgId: clampStr(orgId, 128) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit logging should not block primary user operations if offline
  }
}

export async function seedStarterHospitalityPortfolio(user: User): Promise<void> {
  try {
    const existingProps = await getDocs(query(collection(db, 'properties'), where('status', '==', 'active'), limit(1)));
    if (!existingProps.empty) {
      return;
    }

    const batch = writeBatch(db);
    const orgId = 'org_eventora_global';
    const ownerEmail = clampStr(user.email || ADMIN_EMAIL, BLUEPRINT_LIMITS.EMAIL_MAX);

    batch.set(doc(db, 'organisations', orgId), {
      name: 'Eventora International Collection',
      country: 'Switzerland',
      currency: 'USD',
      ownerId: user.uid,
      ownerEmail,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const propertiesData = [
      {
        id: 'prop-coastal-sanctuary',
        name: 'Amanza Cliffside Sanctuary',
        type: 'resort',
        city: 'Amalfi',
        country: 'Italy',
        address: 'Via Scogliera 14, 84011 Amalfi SA',
        description: 'Mediterranean limestone suites cantilevered above the Tyrrhenian horizon with private pier, twilight infinity pool, and Michelin coastal dining.',
        imageUrl: GENERATED_IMAGES.heroResort,
        operatingHours: '24/7 Concierge · Check-in 15:00 · Check-out 12:00',
        policies: 'Express QR arrival enabled. Quiet sanctuary hours after 22:30.',
        rating: 4.9,
        baseRate: 940,
        currency: 'USD',
        amenities: ['Infinity Pool', 'Private Pier', 'Thermal Spa', 'Helipad', 'Atelier Dining'],
      },
      {
        id: 'prop-alpine-grand',
        name: 'Kronberg Alpine Grand',
        type: 'hotel',
        city: 'St. Moritz',
        country: 'Switzerland',
        address: 'Via Somplaz 28, 7500 St. Moritz',
        description: 'Heritage stone and timber alpine sanctuary featuring a glass winter conservatory, hydrotherapy suites, and private mountain guides.',
        imageUrl: GENERATED_IMAGES.alpineGrand,
        operatingHours: '24/7 Reception · Spa 07:00–22:00',
        policies: 'Complimentary ski valet and verified digital guest key included.',
        rating: 4.8,
        baseRate: 780,
        currency: 'USD',
        amenities: ['Glass Conservatory', 'Alpine Spa', 'Ski Valet', 'Wine Cellar'],
      },
      {
        id: 'prop-urban-flagship',
        name: 'Aurelia Metropolitan & Summit',
        type: 'event_venue',
        city: 'Zurich',
        country: 'Switzerland',
        address: 'Bahnhofquai 92, 8001 Zürich',
        description: 'Architectural city flagship and international executive summit venue with grand ballroom, travertine atrium, and high-security delegate check-in.',
        imageUrl: GENERATED_IMAGES.urbanFlagship,
        operatingHours: '24/7 Executive Desk · Ballroom 06:00–00:00',
        policies: 'QR delegate badge required for executive summit halls.',
        rating: 4.9,
        baseRate: 620,
        currency: 'USD',
        amenities: ['Grand Ballroom', 'Boardrooms', 'Chauffeur Fleet', 'Fine Dining'],
      },
    ];

    for (const prop of propertiesData) {
      batch.set(doc(db, 'properties', prop.id), {
        orgId,
        ownerId: user.uid,
        name: prop.name,
        type: prop.type,
        city: prop.city,
        country: prop.country,
        address: prop.address,
        description: prop.description,
        imageUrl: prop.imageUrl,
        operatingHours: prop.operatingHours,
        policies: prop.policies,
        rating: prop.rating,
        baseRate: prop.baseRate,
        currency: prop.currency,
        amenities: prop.amenities,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const roomsData = [
      { id: 'rm-101', propertyId: 'prop-coastal-sanctuary', roomNumber: '101', floor: 1, category: 'Horizon Terrace King', ratePerNight: 940, capacity: 2, status: 'available', housekeepingStatus: 'clean' },
      { id: 'rm-204', propertyId: 'prop-coastal-sanctuary', roomNumber: '204', floor: 2, category: 'Presidential Cliff Suite', ratePerNight: 1450, capacity: 4, status: 'available', housekeepingStatus: 'clean' },
      { id: 'rm-208', propertyId: 'prop-coastal-sanctuary', roomNumber: '208', floor: 2, category: 'Mediterranean Corner Suite', ratePerNight: 1120, capacity: 3, status: 'cleaning', housekeepingStatus: 'dirty' },
      { id: 'rm-301', propertyId: 'prop-alpine-grand', roomNumber: '301', floor: 3, category: 'Alpine Conservatory Suite', ratePerNight: 780, capacity: 2, status: 'available', housekeepingStatus: 'clean' },
      { id: 'rm-305', propertyId: 'prop-alpine-grand', roomNumber: '305', floor: 3, category: 'Engadin Chalet Residence', ratePerNight: 1290, capacity: 4, status: 'available', housekeepingStatus: 'clean' },
      { id: 'rm-402', propertyId: 'prop-urban-flagship', roomNumber: '402', floor: 4, category: 'Executive Atrium King', ratePerNight: 620, capacity: 2, status: 'available', housekeepingStatus: 'clean' },
      { id: 'rm-410', propertyId: 'prop-urban-flagship', roomNumber: '410', floor: 4, category: 'Diplomatic Penthouse', ratePerNight: 1580, capacity: 4, status: 'available', housekeepingStatus: 'clean' },
    ];

    for (const rm of roomsData) {
      batch.set(doc(db, 'rooms', rm.id), {
        orgId,
        ownerId: user.uid,
        propertyId: rm.propertyId,
        roomNumber: rm.roomNumber,
        floor: rm.floor,
        category: rm.category,
        ratePerNight: rm.ratePerNight,
        currency: 'USD',
        capacity: rm.capacity,
        status: rm.status,
        housekeepingStatus: rm.housekeepingStatus,
        currentGuestName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const eventsData = [
      {
        id: 'evt-global-summit',
        propertyId: 'prop-urban-flagship',
        venueName: 'Aurelia Grand Ballroom',
        title: 'International Hospitality Leadership Forum 2026',
        category: 'Executive Summit',
        date: '2026-12-18',
        startTime: '09:00',
        endTime: '18:30',
        capacity: 240,
        registeredCount: 168,
        attendedCount: 0,
        ticketPrice: 350,
        imageUrl: GENERATED_IMAGES.galaBallroom,
        status: 'upcoming',
      },
      {
        id: 'evt-atelier-tasting',
        propertyId: 'prop-coastal-sanctuary',
        venueName: 'Cliffside Tasting Pavilion',
        title: 'Winter Solstice Seven-Course Wine & Culinary Salon',
        category: 'Culinary Gala',
        date: '2026-12-21',
        startTime: '19:30',
        endTime: '23:00',
        capacity: 48,
        registeredCount: 34,
        attendedCount: 0,
        ticketPrice: 220,
        imageUrl: GENERATED_IMAGES.diningAtelier,
        status: 'upcoming',
      },
    ];

    for (const evt of eventsData) {
      batch.set(doc(db, 'events', evt.id), {
        orgId,
        ownerId: user.uid,
        propertyId: evt.propertyId,
        venueName: evt.venueName,
        title: evt.title,
        category: evt.category,
        date: evt.date,
        startTime: evt.startTime,
        endTime: evt.endTime,
        capacity: evt.capacity,
        registeredCount: evt.registeredCount,
        attendedCount: evt.attendedCount,
        ticketPrice: evt.ticketPrice,
        currency: 'USD',
        imageUrl: evt.imageUrl,
        status: evt.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const staffData = [
      { id: 'stf-1', propertyId: 'prop-coastal-sanctuary', fullName: 'Elena Rossi', email: 'elena.rossi@eventora.hospitality', department: 'Reception', designation: 'Front Office Director', shift: '07:00–15:00', attendanceStatus: 'on_duty' },
      { id: 'stf-2', propertyId: 'prop-coastal-sanctuary', fullName: 'Marco Bellini', email: 'marco.bellini@eventora.hospitality', department: 'Housekeeping', designation: 'Executive Housekeeper', shift: '08:00–16:00', attendanceStatus: 'on_duty' },
      { id: 'stf-3', propertyId: 'prop-urban-flagship', fullName: 'Lukas Meier', email: 'lukas.meier@eventora.hospitality', department: 'Event Management', designation: 'Head of Conferences', shift: '09:00–18:00', attendanceStatus: 'on_duty' },
      { id: 'stf-4', propertyId: 'prop-alpine-grand', fullName: 'Claire Moreau', email: 'claire.moreau@eventora.hospitality', department: 'Restaurant', designation: 'Maître D’', shift: '14:00–23:00', attendanceStatus: 'on_duty' },
    ];

    for (const s of staffData) {
      batch.set(doc(db, 'staff_members', s.id), {
        orgId,
        ownerId: user.uid,
        propertyId: s.propertyId,
        fullName: s.fullName,
        email: s.email,
        department: s.department,
        designation: s.designation,
        shift: s.shift,
        attendanceStatus: s.attendanceStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'staff_tasks', 'tsk-1'), {
      orgId,
      ownerId: user.uid,
      propertyId: 'prop-coastal-sanctuary',
      department: 'Housekeeping',
      title: 'Suite 208 deep turnover & linen inspection',
      assigneeName: 'Marco Bellini',
      priority: 'high',
      status: 'in_progress',
      dueDate: '2026-12-01',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', `ntf_${user.uid.slice(0, 8)}_welcome`), {
      userId: user.uid,
      orgId,
      type: 'welcome',
      title: 'Welcome to EVENTORA & Guestora',
      body: 'Your digital guest identity and flagship hospitality portfolio are active.',
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'properties');
  }
}

// -----------------------------------------------------------------------------
// Subscriptions (All queries explicitly match firestore.rules list invariants)
// -----------------------------------------------------------------------------

export function subscribeProperties(onData: (items: Property[]) => void): Unsubscribe {
  const q = query(collection(db, 'properties'), where('status', '==', 'active'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Property, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'properties')
  );
}

export function subscribeOrganisations(uid: string, isAdmin: boolean, onData: (items: Organisation[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'organisations'))
    : query(collection(db, 'organisations'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Organisation, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'organisations')
  );
}

export function subscribeAvailableRooms(onData: (items: Room[]) => void): Unsubscribe {
  const q = query(collection(db, 'rooms'), where('status', '==', 'available'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Room, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
  );
}

export function subscribeOwnerRooms(uid: string, isAdmin: boolean, onData: (items: Room[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'rooms'))
    : query(collection(db, 'rooms'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Room, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'rooms')
  );
}

export function subscribeGuestReservations(uid: string, onData: (items: Reservation[]) => void): Unsubscribe {
  const q = query(collection(db, 'reservations'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'reservations')
  );
}

export function subscribeOwnerReservations(uid: string, isAdmin: boolean, onData: (items: Reservation[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'reservations'))
    : query(collection(db, 'reservations'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'reservations')
  );
}

export function subscribeEvents(onData: (items: HospitalityEvent[]) => void): Unsubscribe {
  const q = query(collection(db, 'events'), where('status', 'in', ['upcoming', 'live']));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HospitalityEvent, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'events')
  );
}

export function subscribeUserTickets(uid: string, onData: (items: EventTicket[]) => void): Unsubscribe {
  const q = query(collection(db, 'event_tickets'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventTicket, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'event_tickets')
  );
}

export function subscribeOwnerTickets(uid: string, isAdmin: boolean, onData: (items: EventTicket[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'event_tickets'))
    : query(collection(db, 'event_tickets'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventTicket, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'event_tickets')
  );
}

export function subscribeUserServiceRequests(uid: string, onData: (items: ServiceRequest[]) => void): Unsubscribe {
  const q = query(collection(db, 'service_requests'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRequest, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'service_requests')
  );
}

export function subscribeOwnerServiceRequests(uid: string, isAdmin: boolean, onData: (items: ServiceRequest[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'service_requests'))
    : query(collection(db, 'service_requests'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRequest, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'service_requests')
  );
}

export function subscribeUserDiningOrders(uid: string, onData: (items: DiningOrder[]) => void): Unsubscribe {
  const q = query(collection(db, 'dining_orders'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiningOrder, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'dining_orders')
  );
}

export function subscribeOwnerDiningOrders(uid: string, isAdmin: boolean, onData: (items: DiningOrder[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'dining_orders'))
    : query(collection(db, 'dining_orders'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiningOrder, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'dining_orders')
  );
}

export function subscribeStaffMembers(uid: string, isAdmin: boolean, onData: (items: StaffMember[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'staff_members'))
    : query(collection(db, 'staff_members'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'staff_members')
  );
}

export function subscribeStaffTasks(uid: string, isAdmin: boolean, onData: (items: StaffTask[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'staff_tasks'))
    : query(collection(db, 'staff_tasks'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffTask, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'staff_tasks')
  );
}

export function subscribeUserInvoices(uid: string, onData: (items: Invoice[]) => void): Unsubscribe {
  const q = query(collection(db, 'invoices'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
  );
}

export function subscribeOwnerInvoices(uid: string, isAdmin: boolean, onData: (items: Invoice[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'invoices'))
    : query(collection(db, 'invoices'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
  );
}

export function subscribeNotifications(uid: string, onData: (items: NotificationItem[]) => void): Unsubscribe {
  const q = query(collection(db, 'notifications'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
  );
}

// -----------------------------------------------------------------------------
// Mutations
// -----------------------------------------------------------------------------

export async function createOrganisation(user: User, input: { name: string; country: string; currency: string }): Promise<string> {
  const orgId = `org_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'organisations', orgId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.ORG_NAME_MAX),
      country: clampStr(input.country, 80),
      currency: clampStr(input.currency, 6).toUpperCase(),
      ownerId: user.uid,
      ownerEmail: clampStr(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(user, 'ORG_CREATED', 'organisations', orgId, orgId);
    return orgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organisations/${orgId}`);
  }
}

export async function createProperty(
  user: User,
  input: {
    orgId: string;
    name: string;
    type: Property['type'];
    city: string;
    country: string;
    address: string;
    description: string;
    baseRate: number;
    currency: string;
    amenities: string[];
    imageUrl: string;
  }
): Promise<string> {
  const propertyId = `prop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'properties', propertyId), {
      orgId: input.orgId,
      ownerId: user.uid,
      name: clampStr(input.name, BLUEPRINT_LIMITS.ORG_NAME_MAX),
      type: input.type,
      city: clampStr(input.city, BLUEPRINT_LIMITS.CITY_MAX),
      country: clampStr(input.country, BLUEPRINT_LIMITS.CITY_MAX),
      address: clampStr(input.address, 240),
      description: clampStr(input.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
      imageUrl: clampStr(input.imageUrl || GENERATED_IMAGES.urbanFlagship, 500),
      operatingHours: '24/7 Reception · Check-in 15:00 · Check-out 12:00',
      policies: 'Digital Guest ID & QR check-in enabled.',
      rating: 4.9,
      baseRate: Math.max(0, Number(input.baseRate) || 450),
      currency: clampStr(input.currency || 'USD', 6),
      amenities: input.amenities.slice(0, 12),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(user, 'PROPERTY_CREATED', 'properties', propertyId, input.orgId);
    return propertyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `properties/${propertyId}`);
  }
}

export async function createRoom(
  user: User,
  input: {
    orgId: string;
    propertyId: string;
    roomNumber: string;
    floor: number;
    category: string;
    ratePerNight: number;
    currency: string;
    capacity: number;
  }
): Promise<string> {
  const roomId = `rm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'rooms', roomId), {
      orgId: input.orgId,
      ownerId: user.uid,
      propertyId: input.propertyId,
      roomNumber: clampStr(input.roomNumber, 24),
      floor: Number(input.floor) || 1,
      category: clampStr(input.category, 80),
      ratePerNight: Math.max(0, Number(input.ratePerNight) || 350),
      currency: clampStr(input.currency || 'USD', 6),
      capacity: Math.min(20, Math.max(1, Number(input.capacity) || 2)),
      status: 'available',
      housekeepingStatus: 'clean',
      currentGuestName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return roomId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}`);
  }
}

export async function updateRoomOperationalStatus(
  user: User,
  roomId: string,
  status: RoomStatus,
  housekeepingStatus: HousekeepingStatus,
  currentGuestName?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status,
      housekeepingStatus,
      currentGuestName: clampStr(currentGuestName ?? '', BLUEPRINT_LIMITS.NAME_MAX),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(user, `ROOM_STATUS_${status.toUpperCase()}`, 'rooms', roomId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function createReservationWithInvoice(
  user: User,
  input: {
    property: Property;
    room?: Room;
    roomCategory: string;
    checkInDate: string;
    checkOutDate: string;
    guestsCount: number;
    nights: number;
    nightlyRate: number;
    specialRequests: string;
    guestPhone?: string;
  }
): Promise<{ reservationId: string; bookingRef: string; qrToken: string }> {
  const reservationId = `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const invoiceId = `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const bookingRef = `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const qrToken = `EVENTORA-STAY:${bookingRef}:${user.uid.slice(0, 6)}`;

  const subtotal = Math.max(1, input.nights) * Math.max(0, input.nightlyRate);
  const taxAmount = Math.round(subtotal * 0.12);
  const totalAmount = subtotal + taxAmount;
  const currency = input.property.currency || 'USD';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reservations', reservationId), {
      orgId: input.property.orgId,
      ownerId: input.property.ownerId,
      userId: user.uid,
      propertyId: input.property.id,
      propertyName: clampStr(input.property.name, 140),
      roomId: input.room?.id || '',
      roomNumber: input.room?.roomNumber || 'Assigned at Check-In',
      roomCategory: clampStr(input.roomCategory, 80),
      bookingRef,
      guestName: clampStr(user.displayName || user.email?.split('@')[0] || 'Guest', BLUEPRINT_LIMITS.NAME_MAX),
      guestEmail: clampStr(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
      guestPhone: clampStr(input.guestPhone || '', BLUEPRINT_LIMITS.PHONE_MAX),
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      guestsCount: Math.min(20, Math.max(1, input.guestsCount)),
      totalAmount,
      currency,
      status: 'confirmed',
      checkInMethod: 'pending',
      qrToken,
      specialRequests: clampStr(input.specialRequests, 500),
      paymentStatus: 'unpaid',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'invoices', invoiceId), {
      orgId: input.property.orgId,
      ownerId: input.property.ownerId,
      propertyId: input.property.id,
      reservationId,
      userId: user.uid,
      guestName: clampStr(user.displayName || user.email?.split('@')[0] || 'Guest', BLUEPRINT_LIMITS.NAME_MAX),
      invoiceNumber: `INV-${bookingRef.replace('EVT-', '')}`,
      subtotal,
      taxAmount,
      discountAmount: 0,
      totalAmount,
      currency,
      paymentStatus: 'unpaid',
      paymentMode: 'demonstration',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', `ntf_${Date.now().toString(36)}`), {
      userId: user.uid,
      orgId: input.property.orgId,
      type: 'reservation',
      title: `Stay Confirmed · ${bookingRef}`,
      body: `Your reservation at ${input.property.name} (${input.checkInDate} to ${input.checkOutDate}) is confirmed.`,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    await writeAuditLog(user, 'RESERVATION_CREATED', 'reservations', reservationId, input.property.orgId);
    return { reservationId, bookingRef, qrToken };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reservations/${reservationId}`);
  }
}

export async function processReservationCheckIn(
  user: User,
  reservation: Reservation,
  method: string,
  assignedRoom?: Room
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reservations', reservation.id), {
      status: 'checked_in',
      checkInMethod: clampStr(method, 40),
      ...(assignedRoom ? { roomId: assignedRoom.id, roomNumber: assignedRoom.roomNumber } : {}),
      updatedAt: serverTimestamp(),
    });
    if (assignedRoom && (reservation.ownerId === user.uid || isBootstrappedAdminEmail(user.email))) {
      await updateDoc(doc(db, 'rooms', assignedRoom.id), {
        status: 'occupied',
        currentGuestName: clampStr(reservation.guestName, BLUEPRINT_LIMITS.NAME_MAX),
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(user, 'GUEST_CHECKED_IN', 'reservations', reservation.id, reservation.orgId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservation.id}`);
  }
}

export async function processReservationCheckOut(
  user: User,
  reservation: Reservation,
  room?: Room
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reservations', reservation.id), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
    if (room && (reservation.ownerId === user.uid || isBootstrappedAdminEmail(user.email))) {
      await updateDoc(doc(db, 'rooms', room.id), {
        status: 'cleaning',
        housekeepingStatus: 'dirty',
        currentGuestName: '',
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(user, 'GUEST_CHECKED_OUT', 'reservations', reservation.id, reservation.orgId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservation.id}`);
  }
}

export async function cancelGuestReservation(user: User, reservationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'reservations', reservationId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(user, 'RESERVATION_CANCELLED', 'reservations', reservationId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservationId}`);
  }
}

export async function settleInvoiceDemo(user: User, invoice: Invoice): Promise<void> {
  try {
    await updateDoc(doc(db, 'invoices', invoice.id), {
      paymentStatus: 'demo_paid',
      paymentMode: 'demonstration',
      updatedAt: serverTimestamp(),
    });
    if (invoice.reservationId) {
      await updateDoc(doc(db, 'reservations', invoice.reservationId), {
        paymentStatus: 'demo_paid',
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(user, 'INVOICE_DEMO_SETTLED', 'invoices', invoice.id, invoice.orgId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `invoices/${invoice.id}`);
  }
}

export async function createHospitalityEvent(
  user: User,
  input: {
    property: Property;
    title: string;
    category: string;
    venueName: string;
    date: string;
    startTime: string;
    endTime: string;
    capacity: number;
    ticketPrice: number;
  }
): Promise<string> {
  const eventId = `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'events', eventId), {
      orgId: input.property.orgId,
      ownerId: user.uid,
      propertyId: input.property.id,
      venueName: clampStr(input.venueName, 140),
      title: clampStr(input.title, 160),
      category: clampStr(input.category, 60),
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      capacity: Math.max(1, Number(input.capacity) || 100),
      registeredCount: 0,
      attendedCount: 0,
      ticketPrice: Math.max(0, Number(input.ticketPrice) || 0),
      currency: input.property.currency || 'USD',
      imageUrl: GENERATED_IMAGES.galaBallroom,
      status: 'upcoming',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return eventId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${eventId}`);
  }
}

export async function registerForEvent(
  user: User,
  event: HospitalityEvent,
  tier: 'standard' | 'vip' | 'executive'
): Promise<{ ticketId: string; qrCode: string }> {
  const ticketId = `tkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const qrCode = `EVENTORA-TKT:${event.id.slice(-6).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'event_tickets', ticketId), {
      orgId: event.orgId,
      ownerId: event.ownerId,
      eventId: event.id,
      eventTitle: clampStr(event.title, 160),
      propertyId: event.propertyId,
      userId: user.uid,
      attendeeName: clampStr(user.displayName || 'Guest', BLUEPRINT_LIMITS.NAME_MAX),
      attendeeEmail: clampStr(user.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
      tier,
      qrCode,
      checkedIn: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'events', event.id), {
      registeredCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog(user, 'EVENT_TICKET_ISSUED', 'event_tickets', ticketId, event.orgId);
    return { ticketId, qrCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `event_tickets/${ticketId}`);
  }
}

export async function verifyEventTicketCheckIn(user: User, ticket: EventTicket): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'event_tickets', ticket.id), {
      checkedIn: true,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'events', ticket.eventId), {
      attendedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog(user, 'EVENT_TICKET_SCANNED', 'event_tickets', ticket.id, ticket.orgId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `event_tickets/${ticket.id}`);
  }
}

export async function createServiceRequest(
  user: User,
  input: {
    property: Property;
    roomNumber: string;
    category: ServiceCategory;
    title: string;
    notes: string;
    priority: 'standard' | 'urgent' | 'vip';
  }
): Promise<string> {
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'service_requests', requestId), {
      orgId: input.property.orgId,
      ownerId: input.property.ownerId,
      propertyId: input.property.id,
      userId: user.uid,
      guestName: clampStr(user.displayName || user.email?.split('@')[0] || 'Guest', BLUEPRINT_LIMITS.NAME_MAX),
      roomNumber: clampStr(input.roomNumber || 'Lobby', 24),
      category: input.category,
      title: clampStr(input.title, BLUEPRINT_LIMITS.TITLE_MAX),
      notes: clampStr(input.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      priority: input.priority,
      status: 'pending',
      assignedStaffName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `service_requests/${requestId}`);
  }
}

export async function updateServiceRequestStatus(
  requestId: string,
  status: ServiceRequest['status'],
  assignedStaffName?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'service_requests', requestId), {
      status,
      ...(assignedStaffName !== undefined ? { assignedStaffName: clampStr(assignedStaffName, BLUEPRINT_LIMITS.NAME_MAX) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `service_requests/${requestId}`);
  }
}

export async function createDiningOrder(
  user: User,
  input: {
    property: Property;
    orderType: 'room_service' | 'table_reservation';
    roomOrTable: string;
    itemsSummary: string;
    totalAmount: number;
    dietaryNotes: string;
  }
): Promise<string> {
  const orderId = `din_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'dining_orders', orderId), {
      orgId: input.property.orgId,
      ownerId: input.property.ownerId,
      propertyId: input.property.id,
      userId: user.uid,
      guestName: clampStr(user.displayName || user.email?.split('@')[0] || 'Guest', BLUEPRINT_LIMITS.NAME_MAX),
      orderType: input.orderType,
      roomOrTable: clampStr(input.roomOrTable, 40),
      itemsSummary: clampStr(input.itemsSummary, BLUEPRINT_LIMITS.ITEMS_SUMMARY_MAX),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      currency: input.property.currency || 'USD',
      dietaryNotes: clampStr(input.dietaryNotes, 300),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dining_orders/${orderId}`);
  }
}

export async function updateDiningOrderStatus(orderId: string, status: DiningOrder['status']): Promise<void> {
  try {
    await updateDoc(doc(db, 'dining_orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dining_orders/${orderId}`);
  }
}

export async function createStaffMember(
  user: User,
  input: {
    property: Property;
    fullName: string;
    email: string;
    department: StaffMember['department'];
    designation: string;
    shift: string;
  }
): Promise<string> {
  const staffId = `stf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'staff_members', staffId), {
      orgId: input.property.orgId,
      ownerId: user.uid,
      propertyId: input.property.id,
      fullName: clampStr(input.fullName, BLUEPRINT_LIMITS.NAME_MAX),
      email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
      department: input.department,
      designation: clampStr(input.designation, 80),
      shift: clampStr(input.shift, 40),
      attendanceStatus: 'on_duty',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return staffId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staff_members/${staffId}`);
  }
}

export async function createStaffTask(
  user: User,
  input: {
    property: Property;
    department: string;
    title: string;
    assigneeName: string;
    priority: StaffTask['priority'];
    dueDate: string;
  }
): Promise<string> {
  const taskId = `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'staff_tasks', taskId), {
      orgId: input.property.orgId,
      ownerId: user.uid,
      propertyId: input.property.id,
      department: clampStr(input.department, 60),
      title: clampStr(input.title, BLUEPRINT_LIMITS.TITLE_MAX),
      assigneeName: clampStr(input.assigneeName, BLUEPRINT_LIMITS.NAME_MAX),
      priority: input.priority,
      status: 'open',
      dueDate: clampStr(input.dueDate, 32),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staff_tasks/${taskId}`);
  }
}

export async function updateStaffTaskStatus(taskId: string, status: StaffTask['status']): Promise<void> {
  try {
    await updateDoc(doc(db, 'staff_tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staff_tasks/${taskId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}
