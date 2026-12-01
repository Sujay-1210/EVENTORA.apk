/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  ensureUserAccount,
  isBootstrappedAdminEmail,
  seedStarterHospitalityPortfolio,
  subscribeAvailableRooms,
  subscribeEvents,
  subscribeGuestReservations,
  subscribeNotifications,
  subscribeOrganisations,
  subscribeOwnerDiningOrders,
  subscribeOwnerInvoices,
  subscribeOwnerReservations,
  subscribeOwnerRooms,
  subscribeOwnerServiceRequests,
  subscribeOwnerTickets,
  subscribeProperties,
  subscribeStaffMembers,
  subscribeStaffTasks,
  subscribeUserDiningOrders,
  subscribeUserInvoices,
  subscribeUserServiceRequests,
  subscribeUserTickets,
} from './services/firestoreService';
import type {
  DiningOrder,
  EventTicket,
  HospitalityEvent,
  Invoice,
  NotificationItem,
  Organisation,
  Property,
  Reservation,
  Room,
  ServiceRequest,
  StaffMember,
  StaffTask,
  SupportedLanguage,
  UserAccount,
} from './types/hospitality';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/PwaControls';
import { PublicShowcase } from './components/PublicShowcase';
import { GuestoraWorkspace } from './components/GuestoraWorkspace';
import { OperationsWorkspace } from './components/OperationsWorkspace';

function mergeById<T extends { id: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of a) map.set(item.id, item);
  for (const item of b) map.set(item.id, item);
  return Array.from(map.values());
}

function EventoraApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'showcase' | 'guestora' | 'operations'>('showcase');
  const [pendingBookProperty, setPendingBookProperty] = useState<Property | null>(null);
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [darkMode, setDarkMode] = useState(false);

  // Firestore synced state
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [ownerRooms, setOwnerRooms] = useState<Room[]>([]);
  const [guestReservations, setGuestReservations] = useState<Reservation[]>([]);
  const [ownerReservations, setOwnerReservations] = useState<Reservation[]>([]);
  const [events, setEvents] = useState<HospitalityEvent[]>([]);
  const [userTickets, setUserTickets] = useState<EventTicket[]>([]);
  const [ownerTickets, setOwnerTickets] = useState<EventTicket[]>([]);
  const [userRequests, setUserRequests] = useState<ServiceRequest[]>([]);
  const [ownerRequests, setOwnerRequests] = useState<ServiceRequest[]>([]);
  const [userDining, setUserDining] = useState<DiningOrder[]>([]);
  const [ownerDining, setOwnerDining] = useState<DiningOrder[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [staffTasks, setStaffTasks] = useState<StaffTask[]>([]);
  const [userInvoices, setUserInvoices] = useState<Invoice[]>([]);
  const [ownerInvoices, setOwnerInvoices] = useState<Invoice[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const account = await ensureUserAccount(user, language);
          setUserAccount(account);
          if (account.preferredLanguage) {
            setLanguage(account.preferredLanguage);
          }
          await seedStarterHospitalityPortfolio(user);
          setViewMode((prev) => (prev === 'showcase' && pendingBookProperty ? 'guestora' : prev));
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
        }
      } else {
        setUserAccount(null);
        setOrganisations([]);
        setProperties([]);
        setAvailableRooms([]);
        setOwnerRooms([]);
        setGuestReservations([]);
        setOwnerReservations([]);
        setEvents([]);
        setUserTickets([]);
        setOwnerTickets([]);
        setUserRequests([]);
        setOwnerRequests([]);
        setUserDining([]);
        setOwnerDining([]);
        setStaffMembers([]);
        setStaffTasks([]);
        setUserInvoices([]);
        setOwnerInvoices([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [pendingBookProperty]);

  const isAdmin = Boolean(
    authUser && (isBootstrappedAdminEmail(authUser.email) || userAccount?.role === 'super_admin')
  );

  // Attach Firestore real-time listeners only when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    const uid = authUser.uid;
    const unsubs = [
      subscribeProperties(setProperties),
      subscribeAvailableRooms(setAvailableRooms),
      subscribeEvents(setEvents),
      subscribeOrganisations(uid, isAdmin, setOrganisations),
      subscribeOwnerRooms(uid, isAdmin, setOwnerRooms),
      subscribeGuestReservations(uid, setGuestReservations),
      subscribeOwnerReservations(uid, isAdmin, setOwnerReservations),
      subscribeUserTickets(uid, setUserTickets),
      subscribeOwnerTickets(uid, isAdmin, setOwnerTickets),
      subscribeUserServiceRequests(uid, setUserRequests),
      subscribeOwnerServiceRequests(uid, isAdmin, setOwnerRequests),
      subscribeUserDiningOrders(uid, setUserDining),
      subscribeOwnerDiningOrders(uid, isAdmin, setOwnerDining),
      subscribeStaffMembers(uid, isAdmin, setStaffMembers),
      subscribeStaffTasks(uid, isAdmin, setStaffTasks),
      subscribeUserInvoices(uid, setUserInvoices),
      subscribeOwnerInvoices(uid, isAdmin, setOwnerInvoices),
      subscribeNotifications(uid, setNotifications),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, authUser, isAdmin]);

  const allRooms = useMemo(() => mergeById(availableRooms, ownerRooms), [availableRooms, ownerRooms]);
  const allReservations = useMemo(() => mergeById(guestReservations, ownerReservations), [guestReservations, ownerReservations]);
  const allTickets = useMemo(() => mergeById(userTickets, ownerTickets), [userTickets, ownerTickets]);
  const allServiceRequests = useMemo(() => mergeById(userRequests, ownerRequests), [userRequests, ownerRequests]);
  const allDiningOrders = useMemo(() => mergeById(userDining, ownerDining), [userDining, ownerDining]);
  const allInvoices = useMemo(() => mergeById(userInvoices, ownerInvoices), [userInvoices, ownerInvoices]);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void getRedirectResult(auth).catch((err) => {
        setAuthError(err instanceof Error ? err.message : 'Google sign-in redirect failed.');
      });
    }
  }, []);

  const handleGoogleSignIn = async (targetMode: 'guestora' | 'operations' = 'guestora') => {
    setSigningIn(true);
    setAuthError(null);
    try {
      if (Capacitor.isNativePlatform()) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      await signInWithPopup(auth, googleProvider);
      setViewMode(targetMode);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setViewMode('showcase');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#14243A] text-[#F8F7F3] flex flex-col items-center justify-center p-6 space-y-4">
        <span className="font-display text-4xl font-semibold tracking-wide">EVENTORA</span>
        <p className="text-xs text-[#C9A96E]">Initializing International Hospitality Ecosystem...</p>
      </div>
    );
  }

  return (
    <>
      {authError && (
        <div className="bg-[#D94B4B] text-white text-xs px-4 py-2 text-center">
          {authError}
        </div>
      )}

      {viewMode === 'showcase' || !authUser || !userAccount ? (
        <PublicShowcase
          properties={properties}
          isSignedIn={Boolean(authUser && userAccount)}
          signingIn={signingIn}
          language={language}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onLanguageChange={setLanguage}
          onSignIn={() => handleGoogleSignIn('guestora')}
          onEnterWorkspace={(mode) => setViewMode(mode)}
          onSelectPropertyToBook={(prop) => {
            setPendingBookProperty(prop);
            if (authUser && userAccount) {
              setViewMode('guestora');
            } else {
              void handleGoogleSignIn('guestora');
            }
          }}
        />
      ) : viewMode === 'guestora' ? (
        <GuestoraWorkspace
          authUser={authUser}
          userAccount={userAccount}
          properties={properties}
          availableRooms={availableRooms}
          reservations={guestReservations}
          events={events}
          tickets={userTickets}
          serviceRequests={userRequests}
          diningOrders={userDining}
          invoices={userInvoices}
          notifications={notifications}
          language={language}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onLanguageChange={setLanguage}
          onSwitchToOperations={() => setViewMode('operations')}
          onBackToShowcase={() => setViewMode('showcase')}
          onSignOut={handleSignOut}
          initialBookProperty={pendingBookProperty}
        />
      ) : (
        <OperationsWorkspace
          authUser={authUser}
          userAccount={userAccount}
          isAdmin={isAdmin}
          organisations={organisations}
          properties={properties}
          rooms={allRooms}
          reservations={allReservations}
          events={events}
          tickets={allTickets}
          serviceRequests={allServiceRequests}
          diningOrders={allDiningOrders}
          staffMembers={staffMembers}
          staffTasks={staffTasks}
          invoices={allInvoices}
          language={language}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onLanguageChange={setLanguage}
          onSwitchToGuestora={() => setViewMode('guestora')}
          onBackToShowcase={() => setViewMode('showcase')}
          onSignOut={handleSignOut}
        />
      )}

      <OfflineIndicator />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EventoraApp />
    </ErrorBoundary>
  );
}
