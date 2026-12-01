import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  CreditCard,
  Download,
  FileText,
  Home,
  MessageSquare,
  Moon,
  Plus,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  User as UserIcon,
  Utensils,
  Wrench,
} from 'lucide-react';
import { CULINARY_MENU, formatMoney, GENERATED_IMAGES, I18N } from '../data/catalog';
import {
  cancelGuestReservation,
  createDiningOrder,
  createReservationWithInvoice,
  createServiceRequest,
  markNotificationRead,
  processReservationCheckIn,
  processReservationCheckOut,
  registerForEvent,
  settleInvoiceDemo,
} from '../services/firestoreService';
import type {
  DiningOrder,
  EventTicket,
  HospitalityEvent,
  Invoice,
  NotificationItem,
  Property,
  Reservation,
  Room,
  ServiceCategory,
  ServiceRequest,
  SupportedLanguage,
  UserAccount,
} from '../types/hospitality';
import { AccountSettingsPanel } from './AccountSettingsPanel';
import { downloadInvoicePdf } from './PdfReportTools';
import { PWAInstallButton } from './PwaControls';
import { SafeImage } from './SafeImage';
import { apiUrl } from '../utils/api';
import { useOnlineStatus } from '../hooks/usePWAInstall';

type GuestTab = 'overview' | 'stays' | 'services' | 'dining' | 'events' | 'folios' | 'concierge' | 'account';

interface GuestoraWorkspaceProps {
  authUser: User;
  userAccount: UserAccount;
  properties: Property[];
  availableRooms: Room[];
  reservations: Reservation[];
  events: HospitalityEvent[];
  tickets: EventTicket[];
  serviceRequests: ServiceRequest[];
  diningOrders: DiningOrder[];
  invoices: Invoice[];
  notifications: NotificationItem[];
  language: SupportedLanguage;
  darkMode: boolean;
  onToggleDark: () => void;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onSwitchToOperations: () => void;
  onBackToShowcase: () => void;
  onSignOut: () => Promise<void>;
  initialBookProperty?: Property | null;
}

export const GuestoraWorkspace: React.FC<GuestoraWorkspaceProps> = ({
  authUser,
  userAccount,
  properties,
  availableRooms,
  reservations,
  events,
  tickets,
  serviceRequests,
  diningOrders,
  invoices,
  notifications,
  language,
  darkMode,
  onToggleDark,
  onLanguageChange,
  onSwitchToOperations,
  onBackToShowcase,
  onSignOut,
  initialBookProperty,
}) => {
  const isOnline = useOnlineStatus();
  const t = I18N[language];
  const [activeTab, setActiveTab] = useState<GuestTab>(initialBookProperty ? 'stays' : 'overview');
  const [actionMessage, setActionMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Booking form state
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    initialBookProperty?.id || properties[0]?.id || 'prop-coastal-sanctuary'
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [checkInDate, setCheckInDate] = useState('2026-12-12');
  const [checkOutDate, setCheckOutDate] = useState('2026-12-15');
  const [guestsCount, setGuestsCount] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Check-in / Check-out method state
  const [checkInMethod, setCheckInMethod] = useState<'qr_pass' | 'booking_reference' | 'digital_id' | 'biometric_opt_in'>('qr_pass');
  const [lookupRef, setLookupRef] = useState('');

  // Service Request form state
  const [srvCategory, setSrvCategory] = useState<ServiceCategory>('housekeeping');
  const [srvTitle, setSrvTitle] = useState('');
  const [srvNotes, setSrvNotes] = useState('');
  const [srvPriority, setSrvPriority] = useState<'standard' | 'urgent' | 'vip'>('standard');
  const [srvRoom, setSrvRoom] = useState('204');
  const [aiCatBusy, setAiCatBusy] = useState(false);

  // Dining form state
  const [dietaryFilter, setDietaryFilter] = useState<string>('All');
  const [cartItems, setCartItems] = useState<{ name: string; price: number; qty: number }[]>([]);
  const [diningType, setDiningType] = useState<'room_service' | 'table_reservation'>('room_service');
  const [roomOrTable, setRoomOrTable] = useState('Suite 204');
  const [dietaryNotes, setDietaryNotes] = useState('');

  // Concierge AI Chat
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: 'Welcome to Guestora Concierge. Ask about arrival procedures, local cultural itineraries, dietary accommodations, or property amenities.',
    },
  ]);
  const [chatBusy, setChatBusy] = useState(false);

  const selectedProperty = properties.find((p) => p.id === selectedPropertyId) || properties[0];
  const propertyRooms = availableRooms.filter((r) => r.propertyId === selectedProperty?.id);
  const activeStay = reservations.find((r) => r.status === 'checked_in') || reservations.find((r) => r.status === 'confirmed');
  const unreadCount = notifications.filter((n) => !n.read).length;

  const notifyUser = (type: 'ok' | 'err', text: string) => {
    setActionMessage({ type, text });
    window.setTimeout(() => setActionMessage(null), 5000);
  };

  const calculateNights = () => {
    const start = new Date(checkInDate).getTime();
    const end = new Date(checkOutDate).getTime();
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
    return Number.isFinite(diff) && diff > 0 ? diff : 1;
  };

  const handleBookStay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    if (!isOnline) {
      notifyUser('err', 'Live connection required to confirm a reservation.');
      return;
    }
    setBookingBusy(true);
    try {
      const chosenRoom = propertyRooms.find((r) => r.id === selectedRoomId) || propertyRooms[0];
      const nights = calculateNights();
      const nightlyRate = chosenRoom?.ratePerNight || selectedProperty.baseRate || 650;
      const result = await createReservationWithInvoice(authUser, {
        property: selectedProperty,
        room: chosenRoom,
        roomCategory: chosenRoom?.category || 'Signature Suite',
        checkInDate,
        checkOutDate,
        guestsCount,
        nights,
        nightlyRate,
        specialRequests,
        guestPhone: userAccount.phone,
      });
      setSpecialRequests('');
      notifyUser('ok', `Reservation ${result.bookingRef} confirmed with digital folio and QR pass.`);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Unable to create reservation.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleDigitalCheckIn = async (res: Reservation) => {
    if (!isOnline) {
      notifyUser('err', 'Offline check-in cannot be verified without a live server connection.');
      return;
    }
    if (checkInMethod === 'biometric_opt_in' && !userAccount.consentBiometricOptIn) {
      notifyUser('err', 'Optional biometric verification requires explicit consent in Account > Privacy Consents, or select QR Pass / Booking Reference.');
      return;
    }
    try {
      await processReservationCheckIn(authUser, res, checkInMethod);
      notifyUser('ok', `Digital check-in verified for ${res.bookingRef} via ${checkInMethod.replace('_', ' ')}.`);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  const handleDigitalCheckOut = async (res: Reservation) => {
    if (!isOnline) {
      notifyUser('err', 'Live connection required to verify check-out clearance.');
      return;
    }
    const pendingRequests = serviceRequests.filter((s) => s.status !== 'completed');
    const unpaidInvoice = invoices.find((inv) => inv.reservationId === res.id && inv.paymentStatus === 'unpaid');
    if (unpaidInvoice) {
      notifyUser('err', `Please settle folio ${unpaidInvoice.invoiceNumber} in Folios & Billing before completing check-out.`);
      setActiveTab('folios');
      return;
    }
    if (pendingRequests.length > 0) {
      notifyUser('err', `${pendingRequests.length} active service request(s) still open. Wait for completion or check Services.`);
      return;
    }
    try {
      await processReservationCheckOut(authUser, res);
      notifyUser('ok', `Check-out completed for ${res.bookingRef}. Thank you for staying with EVENTORA.`);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Check-out failed.');
    }
  };

  const handleSmartCategorize = async () => {
    const inputText = srvNotes.trim() || srvTitle.trim();
    if (!inputText) return;
    setAiCatBusy(true);
    try {
      const res = await fetch(apiUrl('/api/ai/categorize'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText }),
      });
      const data = await res.json();
      if (!res.ok) {
        notifyUser('err', data.error || 'AI categorization unavailable.');
        return;
      }
      if (data.category) setSrvCategory(data.category as ServiceCategory);
      if (data.priority) setSrvPriority(data.priority as 'standard' | 'urgent' | 'vip');
      if (data.suggestedTitle) setSrvTitle(data.suggestedTitle);
      notifyUser('ok', `Routed to ${data.department || data.category} (${data.priority || 'standard'}).`);
    } catch {
      notifyUser('err', 'Unable to reach smart categorization endpoint.');
    } finally {
      setAiCatBusy(false);
    }
  };

  const handleCreateServiceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProp = properties.find((p) => p.id === (activeStay?.propertyId || selectedPropertyId)) || properties[0];
    if (!targetProp) return;
    try {
      await createServiceRequest(authUser, {
        property: targetProp,
        roomNumber: activeStay?.roomNumber || srvRoom || 'Lobby',
        category: srvCategory,
        title: srvTitle || `${srvCategory.replace('_', ' ')} request`,
        notes: srvNotes,
        priority: srvPriority,
      });
      setSrvTitle('');
      setSrvNotes('');
      notifyUser('ok', 'Service request dispatched and tracked live.');
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Unable to submit service request.');
    }
  };

  const handleSubmitDiningOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProp = properties.find((p) => p.id === (activeStay?.propertyId || selectedPropertyId)) || properties[0];
    if (!targetProp) return;
    const summary =
      diningType === 'table_reservation'
        ? `Table Reservation for ${guestsCount} guests at ${targetProp.name}`
        : cartItems.map((i) => `${i.qty}x ${i.name}`).join(', ');
    const total = cartItems.reduce((acc, i) => acc + i.price * i.qty, 0);

    if (diningType === 'room_service' && cartItems.length === 0) {
      notifyUser('err', 'Select at least one dish for room service.');
      return;
    }

    try {
      await createDiningOrder(authUser, {
        property: targetProp,
        orderType: diningType,
        roomOrTable,
        itemsSummary: summary,
        totalAmount: diningType === 'table_reservation' ? 0 : total,
        dietaryNotes,
      });
      setCartItems([]);
      setDietaryNotes('');
      notifyUser('ok', diningType === 'table_reservation' ? 'Dining table reservation confirmed.' : 'Room service order sent to the kitchen.');
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Unable to place dining order.');
    }
  };

  const handleSettleDemo = async (invoice: Invoice) => {
    if (!isOnline) {
      notifyUser('err', 'Live connection required. Offline payment settlement is disabled.');
      return;
    }
    try {
      const intentRes = await fetch(apiUrl('/api/payments/intent'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: invoice.totalAmount,
          currency: invoice.currency,
          mode: 'demonstration',
        }),
      });
      const intent = await intentRes.json();
      if (!intentRes.ok || !intent.verified) {
        notifyUser('err', intent.message || 'Payment verification declined.');
        return;
      }
      await settleInvoiceDemo(authUser, invoice);
      notifyUser('ok', `${intent.reference}: Demonstration settlement recorded. No real card was charged.`);
    } catch (err) {
      notifyUser('err', err instanceof Error ? err.message : 'Unable to settle demonstration folio.');
    }
  };

  const handleSendConcierge = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg) return;
    setChatMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setChatInput('');
    setChatBusy(true);
    try {
      const res = await fetch(apiUrl('/api/ai/concierge'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: msg,
          language,
          propertyName: activeStay?.propertyName || selectedProperty?.name || 'EVENTORA Collection',
          guestContext: `Guest: ${userAccount.fullName}, Active Booking: ${activeStay?.bookingRef || 'None'}, Status: ${activeStay?.status || 'Browsing'}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.error || 'Concierge AI service is temporarily unavailable.' },
        ]);
        return;
      }
      setChatMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Network error reaching Guestora Concierge.' },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  const navItems: { id: GuestTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Dashboard', icon: Home },
    { id: 'stays', label: 'Stays & QR', icon: Calendar },
    { id: 'services', label: 'Services', icon: Wrench },
    { id: 'dining', label: 'Dining', icon: Utensils },
    { id: 'events', label: 'Events', icon: Ticket },
    { id: 'folios', label: 'Folios', icon: CreditCard },
    { id: 'concierge', label: 'Concierge', icon: MessageSquare },
    { id: 'account', label: 'Account', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F3] dark:bg-[#0B131E] text-[#182333] dark:text-[#F4F3EE] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#14243A] text-[#F8F7F3] border-r border-white/10 z-30">
        <div className="p-6 border-b border-white/10">
          <button
            type="button"
            onClick={onBackToShowcase}
            className="font-display text-2xl font-semibold tracking-tight text-left cursor-pointer"
          >
            EVENTORA
          </button>
          <p className="text-xs text-[#C9A96E] mt-0.5">Guestora Guest Sanctuary</p>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#C9A96E] text-[#14243A]'
                    : 'text-[#F8F7F3]/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <button
            type="button"
            onClick={onSwitchToOperations}
            className="w-full px-3.5 py-2 rounded-lg border border-[#C9A96E]/50 text-xs font-medium text-[#C9A96E] hover:bg-[#C9A96E]/10 transition cursor-pointer"
          >
            Switch to Operations Suite
          </button>
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-1.5 text-xs text-[#F8F7F3]/75 hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-12">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-20 bg-[#F8F7F3]/92 dark:bg-[#0B131E]/92 backdrop-blur-md border-b border-[#14243A]/10 dark:border-white/10 px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden font-display text-xl font-semibold text-[#14243A] dark:text-[#F8F7F3]">
              Guestora
            </span>
            <span className="hidden md:inline text-xs text-[#78818D] dark:text-[#9CA7B8] truncate">
              Guestora / {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="relative p-2 rounded-lg text-[#78818D] hover:text-[#182333] dark:hover:text-white cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-bold text-[#C9A96E]">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onSwitchToOperations}
              className="md:hidden px-3 py-1.5 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-medium"
            >
              Operations
            </button>
            <span className="text-xs font-medium text-[#182333] dark:text-[#F4F3EE] hidden sm:inline truncate max-w-[160px]">
              {userAccount.fullName}
            </span>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
          {actionMessage && (
            <div
              role="status"
              className={`px-4 py-3 rounded-xl text-xs font-medium border ${
                actionMessage.type === 'ok'
                  ? 'bg-[#23865B]/10 border-[#23865B]/30 text-[#23865B]'
                  : 'bg-[#D94B4B]/10 border-[#D94B4B]/30 text-[#D94B4B]'
              }`}
            >
              {actionMessage.text}
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Welcome & Active Stay Card */}
                <div className="lg:col-span-7 bg-[#14243A] text-[#F8F7F3] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-2">
                    <p className="text-xs text-[#C9A96E]">
                      Welcome back · {userAccount.country || 'International Guest'}
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-semibold">
                      {userAccount.fullName}
                    </h1>
                    <p className="text-sm text-[#F8F7F3]/80">
                      {activeStay
                        ? `Active Stay: ${activeStay.propertyName} (${activeStay.checkInDate} to ${activeStay.checkOutDate})`
                        : 'No active check-in yet. Explore our flagship properties or present your Digital Guest ID on arrival.'}
                    </p>
                  </div>

                  {activeStay ? (
                    <div className="pt-4 border-t border-white/15 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                        <span>Ref: {activeStay.bookingRef}</span>
                        <span>Room: {activeStay.roomNumber || 'Assigned at Desk'}</span>
                        <span className="text-[#C9A96E] uppercase">{activeStay.status.replace('_', ' ')}</span>
                      </div>
                      {/* Check-in Progress Bar */}
                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        {['confirmed', 'checked_in', 'completed'].map((step, i) => {
                          const reached =
                            step === 'confirmed' ||
                            (step === 'checked_in' && (activeStay.status === 'checked_in' || activeStay.status === 'completed')) ||
                            (step === 'completed' && activeStay.status === 'completed');
                          return (
                            <div
                              key={step}
                              className={`py-2 px-3 rounded-lg text-center ${
                                reached ? 'bg-[#C9A96E] text-[#14243A] font-semibold' : 'bg-white/10 text-white/60'
                              }`}
                            >
                              0{i + 1}. {step === 'confirmed' ? 'Reserved' : step === 'checked_in' ? 'Checked In' : 'Checked Out'}
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {activeStay.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('stays')}
                            className="px-4 py-2 rounded-lg bg-[#C9A96E] text-[#14243A] text-xs font-semibold cursor-pointer"
                          >
                            Proceed to Digital Check-In
                          </button>
                        )}
                        {activeStay.status === 'checked_in' && (
                          <button
                            type="button"
                            onClick={() => void handleDigitalCheckOut(activeStay)}
                            className="px-4 py-2 rounded-lg bg-white text-[#14243A] text-xs font-semibold cursor-pointer"
                          >
                            Complete Digital Check-Out
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('services')}
                          className="px-4 py-2 rounded-lg border border-white/25 text-xs font-medium hover:bg-white/10 cursor-pointer"
                        >
                          Request Guest Service
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab('stays')}
                        className="px-5 py-2.5 rounded-lg bg-[#C9A96E] text-[#14243A] text-xs font-semibold cursor-pointer"
                      >
                        Book a Property Stay
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('events')}
                        className="px-5 py-2.5 rounded-lg border border-white/25 text-xs font-medium hover:bg-white/10 cursor-pointer"
                      >
                        Explore Events
                      </button>
                    </div>
                  )}
                </div>

                {/* Digital Guest ID QR Card */}
                <div className="lg:col-span-5 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 flex flex-col items-center justify-between text-center space-y-4">
                  <div className="w-full flex items-center justify-between text-xs text-[#78818D] dark:text-[#9CA7B8]">
                    <span>{t.digitalGuestId}</span>
                    <span className="font-mono-tabular text-[#14243A] dark:text-[#C9A96E] font-medium">
                      {userAccount.digitalGuestId || 'GST-ACTIVE'}
                    </span>
                  </div>
                  <div className="p-4 rounded-2xl bg-white border border-[#14243A]/10">
                    <QRCodeSVG
                      value={activeStay?.qrToken || `EVENTORA-ID:${userAccount.digitalGuestId || authUser.uid}`}
                      size={148}
                      fgColor="#14243A"
                      bgColor="#FFFFFF"
                    />
                  </div>
                  <p className="text-xs text-[#78818D] dark:text-[#9CA7B8]">
                    {activeStay
                      ? `Pass encoded for ${activeStay.bookingRef} · Present at reception or smart kiosk`
                      : 'Verified hybrid guest pass for property arrival and event access'}
                  </p>
                </div>
              </div>

              {/* Summary Metrics Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Reservations', value: reservations.length, sub: 'Confirmed & Past' },
                  { label: 'Service Requests', value: serviceRequests.length, sub: 'Live Tracked' },
                  { label: 'Event Passes', value: tickets.length, sub: 'QR Tickets' },
                  { label: 'Open Folios', value: invoices.filter((i) => i.paymentStatus === 'unpaid').length, sub: 'Billing & Invoices' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-5"
                  >
                    <p className="text-xs text-[#78818D] dark:text-[#9CA7B8]">{stat.label}</p>
                    <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{stat.value}</p>
                    <p className="mt-0.5 text-xs text-[#78818D] dark:text-[#9CA7B8]">{stat.sub}</p>
                  </div>
                ))}
              </div>

              {/* Notifications */}
              <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-semibold">Recent Updates &amp; Reminders</h2>
                  <span className="text-xs text-[#78818D] tabular-nums">{notifications.length} total</span>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#78818D]">No notifications yet. Confirmations and arrival alerts appear here.</p>
                ) : (
                  <div className="divide-y divide-[#14243A]/10 dark:divide-white/10">
                    {notifications.slice(0, 5).map((ntf) => (
                      <div key={ntf.id} className="py-3 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium">{ntf.title}</p>
                          <p className="text-xs text-[#78818D] dark:text-[#9CA7B8] mt-0.5">{ntf.body}</p>
                        </div>
                        {!ntf.read && (
                          <button
                            type="button"
                            onClick={() => void markNotificationRead(ntf.id)}
                            className="text-xs font-medium text-[#C9A96E] hover:underline shrink-0 cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STAYS & DIGITAL CHECK-IN TAB */}
          {activeTab === 'stays' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* New Reservation Form */}
                <form
                  onSubmit={(e) => void handleBookStay(e)}
                  className="lg:col-span-5 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-display text-2xl font-semibold">Reserve a Stay</h2>
                  <div>
                    <label className="block text-xs font-medium text-[#78818D] mb-1">Property</label>
                    <select
                      value={selectedPropertyId}
                      onChange={(e) => {
                        setSelectedPropertyId(e.target.value);
                        setSelectedRoomId('');
                      }}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    >
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {p.city}, {p.country}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#78818D] mb-1">Suite / Room Category</label>
                    <select
                      value={selectedRoomId}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    >
                      {propertyRooms.length === 0 ? (
                        <option value="">Signature Suite ({formatMoney(selectedProperty?.baseRate || 650)}/night)</option>
                      ) : (
                        propertyRooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            Room {r.roomNumber} · {r.category} ({formatMoney(r.ratePerNight, r.currency)}/night)
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#78818D] mb-1">Arrival</label>
                      <input
                        type="date"
                        required
                        value={checkInDate}
                        onChange={(e) => setCheckInDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#78818D] mb-1">Departure</label>
                      <input
                        type="date"
                        required
                        value={checkOutDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#78818D] mb-1">Guests</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={guestsCount}
                      onChange={(e) => setGuestsCount(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#78818D] mb-1">Special Requests</label>
                    <textarea
                      rows={2}
                      value={specialRequests}
                      onChange={(e) => setSpecialRequests(e.target.value)}
                      placeholder="Airport transfer, feather-free pillows, late arrival..."
                      className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    />
                  </div>

                  <div className="pt-2 border-t border-[#14243A]/10 dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="text-[#78818D]">{calculateNights()} night(s) + 12% hospitality tax</span>
                    <span className="font-semibold text-base tabular-nums">
                      {formatMoney(
                        Math.round(
                          calculateNights() *
                            ((propertyRooms.find((r) => r.id === selectedRoomId) || propertyRooms[0])?.ratePerNight ||
                              selectedProperty?.baseRate ||
                              650) *
                            1.12
                        ),
                        selectedProperty?.currency || 'USD'
                      )}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={bookingBusy}
                    className="w-full py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {bookingBusy ? 'Confirming Reservation...' : 'Confirm Reservation'}
                  </button>
                </form>

                {/* Reservations List & Digital Check-In Controls */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display text-2xl font-semibold">Digital Check-In &amp; Stays</h2>
                      <input
                        type="text"
                        value={lookupRef}
                        onChange={(e) => setLookupRef(e.target.value)}
                        placeholder="Filter by Booking Ref (EVT-...)"
                        className="px-3 py-1.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                      />
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-medium text-[#78818D]">Verification Method for Check-In</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['qr_pass', 'QR Code Pass'],
                            ['booking_reference', 'Booking Reference'],
                            ['digital_id', 'Digital Guest ID'],
                            ['biometric_opt_in', 'Optional Biometric Consent'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setCheckInMethod(id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                              checkInMethod === id
                                ? 'bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A]'
                                : 'bg-[#F1F2F4] dark:bg-[#0B131E] text-[#78818D]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {reservations.length === 0 ? (
                      <p className="text-sm text-[#78818D] py-4">
                        No reservations found yet. Use the form on the left to reserve your first stay.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {reservations
                          .filter(
                            (r) =>
                              !lookupRef.trim() ||
                              r.bookingRef.toLowerCase().includes(lookupRef.trim().toLowerCase())
                          )
                          .map((res) => (
                            <div
                              key={res.id}
                              className="border border-[#14243A]/12 dark:border-white/12 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 text-xs text-[#78818D] font-mono-tabular">
                                  <span className="font-semibold text-[#14243A] dark:text-[#C9A96E]">{res.bookingRef}</span>
                                  <span>·</span>
                                  <span className="uppercase">{res.status.replace('_', ' ')}</span>
                                  <span>·</span>
                                  <span>{formatMoney(res.totalAmount, res.currency)}</span>
                                </div>
                                <h3 className="font-display text-xl font-semibold">{res.propertyName}</h3>
                                <p className="text-xs text-[#78818D]">
                                  {res.roomCategory} · Room {res.roomNumber || 'Assigned'} · {res.checkInDate} → {res.checkOutDate}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {res.status === 'confirmed' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleDigitalCheckIn(res)}
                                      className="px-3.5 py-2 rounded-lg bg-[#23865B] text-white text-xs font-medium hover:opacity-90 cursor-pointer"
                                    >
                                      Verify &amp; Check In
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void cancelGuestReservation(authUser, res.id)}
                                      className="px-3 py-2 rounded-lg border border-[#D94B4B]/40 text-[#D94B4B] text-xs font-medium cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                )}
                                {res.status === 'checked_in' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDigitalCheckOut(res)}
                                    className="px-3.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium cursor-pointer"
                                  >
                                    Verify &amp; Check Out
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SERVICES TAB */}
          {activeTab === 'services' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={(e) => void handleCreateServiceRequest(e)}
                className="lg:col-span-5 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4"
              >
                <h2 className="font-display text-2xl font-semibold">Request Guest Service</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#78818D] mb-1">Category</label>
                    <select
                      value={srvCategory}
                      onChange={(e) => setSrvCategory(e.target.value as ServiceCategory)}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    >
                      <option value="housekeeping">Housekeeping</option>
                      <option value="room_service">Room Service</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="spa">Spa Appointment</option>
                      <option value="transport">Transportation</option>
                      <option value="concierge">Concierge</option>
                      <option value="amenity">Additional Amenities</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#78818D] mb-1">Priority</label>
                    <select
                      value={srvPriority}
                      onChange={(e) => setSrvPriority(e.target.value as 'standard' | 'urgent' | 'vip')}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    >
                      <option value="standard">Standard</option>
                      <option value="urgent">Urgent</option>
                      <option value="vip">VIP Priority</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#78818D] mb-1">Room / Suite Number</label>
                  <input
                    type="text"
                    value={activeStay?.roomNumber || srvRoom}
                    onChange={(e) => setSrvRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#78818D] mb-1">Request Title</label>
                  <input
                    type="text"
                    required
                    value={srvTitle}
                    onChange={(e) => setSrvTitle(e.target.value)}
                    placeholder="e.g., Fresh organic towels & turndown"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#78818D] mb-1">Details</label>
                  <textarea
                    rows={3}
                    value={srvNotes}
                    onChange={(e) => setSrvNotes(e.target.value)}
                    placeholder="Describe timing, preferences, or maintenance details..."
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={aiCatBusy}
                    onClick={() => void handleSmartCategorize()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A96E] text-xs font-medium text-[#14243A] dark:text-[#C9A96E] hover:bg-[#C9A96E]/10 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiCatBusy ? 'Routing...' : 'AI Auto-Categorize'}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                  >
                    Dispatch Request
                  </button>
                </div>
              </form>

              <div className="lg:col-span-7 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold">Live Request Tracker</h2>
                {serviceRequests.length === 0 ? (
                  <p className="text-sm text-[#78818D]">No service requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-[#14243A]/10 dark:divide-white/10">
                    {serviceRequests.map((req) => (
                      <div key={req.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs text-[#78818D] capitalize">
                            {req.category.replace('_', ' ')} · Room {req.roomNumber} · {req.priority}
                          </p>
                          <p className="text-sm font-medium mt-0.5">{req.title}</p>
                          {req.assignedStaffName && (
                            <p className="text-xs text-[#78818D] mt-0.5">Assigned to {req.assignedStaffName}</p>
                          )}
                        </div>
                        <span
                          className={`text-xs font-semibold uppercase whitespace-nowrap ${
                            req.status === 'completed'
                              ? 'text-[#23865B]'
                              : req.status === 'in_progress'
                                ? 'text-[#E4A13A]'
                                : 'text-[#14243A] dark:text-[#C9A96E]'
                          }`}
                        >
                          {req.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DINING TAB */}
          {activeTab === 'dining' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-semibold">Atelier Dining &amp; Room Service</h2>
                  <p className="text-sm text-[#78818D]">Order directly to your suite or reserve a candlelit dining table.</p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#F1F2F4] dark:bg-[#142033] rounded-lg">
                  {['All', 'Gluten-Free', 'Vegetarian', 'Zero-Proof'].map((diet) => (
                    <button
                      key={diet}
                      type="button"
                      onClick={() => setDietaryFilter(diet)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        dietaryFilter === diet
                          ? 'bg-white dark:bg-[#0B131E] text-[#14243A] dark:text-white'
                          : 'text-[#78818D]'
                      }`}
                    >
                      {diet}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {CULINARY_MENU.filter((m) => dietaryFilter === 'All' || m.dietary === dietaryFilter).map((item) => (
                    <div
                      key={item.id}
                      className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <SafeImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <p className="text-xs text-[#78818D]">
                            {item.category} · {item.dietary}
                          </p>
                          <h3 className="font-display text-xl font-semibold mt-0.5">{item.name}</h3>
                          <p className="text-xs text-[#78818D] mt-1">{item.description}</p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#14243A]/10 dark:border-white/10">
                          <span className="text-sm font-semibold tabular-nums">{formatMoney(item.price, item.currency)}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCartItems((prev) => {
                                const existing = prev.find((p) => p.name === item.name);
                                if (existing) {
                                  return prev.map((p) => (p.name === item.name ? { ...p, qty: p.qty + 1 } : p));
                                }
                                return [...prev, { name: item.name, price: item.price, qty: 1 }];
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-5 space-y-5">
                  <form
                    onSubmit={(e) => void handleSubmitDiningOrder(e)}
                    className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4"
                  >
                    <h3 className="font-display text-2xl font-semibold">Dining Order / Table Booking</h3>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDiningType('room_service')}
                        className={`flex-1 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                          diningType === 'room_service'
                            ? 'bg-[#14243A] text-white dark:bg-[#C9A96E] dark:text-[#14243A]'
                            : 'bg-[#F1F2F4] dark:bg-[#0B131E] text-[#78818D]'
                        }`}
                      >
                        Room Service
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiningType('table_reservation')}
                        className={`flex-1 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                          diningType === 'table_reservation'
                            ? 'bg-[#14243A] text-white dark:bg-[#C9A96E] dark:text-[#14243A]'
                            : 'bg-[#F1F2F4] dark:bg-[#0B131E] text-[#78818D]'
                        }`}
                      >
                        Table Reservation
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#78818D] mb-1">
                        {diningType === 'room_service' ? 'Suite / Room Number' : 'Preferred Seating Time & Guests'}
                      </label>
                      <input
                        type="text"
                        required
                        value={roomOrTable}
                        onChange={(e) => setRoomOrTable(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                      />
                    </div>

                    {diningType === 'room_service' && (
                      <div className="border-t border-b border-[#14243A]/10 dark:border-white/10 py-3 space-y-2">
                        {cartItems.length === 0 ? (
                          <p className="text-xs text-[#78818D]">Select dishes from the menu to compose your tray.</p>
                        ) : (
                          cartItems.map((c) => (
                            <div key={c.name} className="flex items-center justify-between text-xs">
                              <span>
                                {c.qty}x {c.name}
                              </span>
                              <span className="font-mono-tabular">{formatMoney(c.price * c.qty)}</span>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-[#78818D] mb-1">Dietary Preferences / Allergies</label>
                      <input
                        type="text"
                        value={dietaryNotes}
                        onChange={(e) => setDietaryNotes(e.target.value)}
                        placeholder="Nut-free, vegan, extra espresso..."
                        className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                    >
                      {diningType === 'room_service' ? 'Send Room Service Order' : 'Reserve Dining Table'}
                    </button>
                  </form>

                  <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
                    <h4 className="text-sm font-semibold">Recent Culinary Orders</h4>
                    {diningOrders.length === 0 ? (
                      <p className="text-xs text-[#78818D]">No orders placed yet.</p>
                    ) : (
                      diningOrders.slice(0, 5).map((ord) => (
                        <div key={ord.id} className="text-xs flex items-center justify-between gap-2 py-2 border-b border-[#14243A]/10 dark:border-white/10 last:border-0">
                          <div>
                            <p className="font-medium">{ord.itemsSummary}</p>
                            <p className="text-[#78818D]">{ord.roomOrTable}</p>
                          </div>
                          <span className="uppercase font-semibold text-[#C9A96E]">{ord.status}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* EVENTS TAB */}
          {activeTab === 'events' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/9] overflow-hidden">
                      <SafeImage
                        src={evt.imageUrl || GENERATED_IMAGES.galaBallroom}
                        alt={evt.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs text-[#78818D] tabular-nums">
                          {evt.category} · {evt.date} · {evt.venueName}
                        </p>
                        <h3 className="font-display text-2xl font-semibold mt-1">{evt.title}</h3>
                        <p className="text-xs text-[#78818D] mt-2 tabular-nums">
                          Capacity: {evt.registeredCount} / {evt.capacity} registered · Ticket {formatMoney(evt.ticketPrice, evt.currency)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const tkt = await registerForEvent(authUser, evt, 'standard');
                              notifyUser('ok', `Event pass ${tkt.qrCode} issued in your QR Wallet.`);
                            } catch (err) {
                              notifyUser('err', err instanceof Error ? err.message : 'Registration failed.');
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                        >
                          Register Standard Pass
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const tkt = await registerForEvent(authUser, evt, 'vip');
                              notifyUser('ok', `VIP pass ${tkt.qrCode} issued in your QR Wallet.`);
                            } catch (err) {
                              notifyUser('err', err instanceof Error ? err.message : 'Registration failed.');
                            }
                          }}
                          className="px-4 py-2 rounded-lg border border-[#C9A96E] text-xs font-semibold text-[#14243A] dark:text-[#C9A96E] cursor-pointer"
                        >
                          Register VIP Pass
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold">My Event QR Tickets</h3>
                {tickets.length === 0 ? (
                  <p className="text-sm text-[#78818D]">Register for any summit or culinary gala above to receive your QR ticket.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tickets.map((tkt) => (
                      <div
                        key={tkt.id}
                        className="border border-[#14243A]/12 dark:border-white/12 rounded-xl p-4 flex items-center gap-4"
                      >
                        <div className="p-2 bg-white rounded-lg border border-[#14243A]/10 shrink-0">
                          <QRCodeSVG value={tkt.qrCode} size={76} fgColor="#14243A" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-mono-tabular text-[#C9A96E] uppercase">{tkt.tier}</p>
                          <p className="text-sm font-semibold truncate">{tkt.eventTitle}</p>
                          <p className="text-[11px] font-mono-tabular text-[#78818D] truncate">{tkt.qrCode}</p>
                          <p className={`text-xs mt-1 font-medium ${tkt.checkedIn ? 'text-[#23865B]' : 'text-[#78818D]'}`}>
                            {tkt.checkedIn ? 'Checked In at Gate' : 'Ready for Gate Scan'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FOLIOS & BILLING TAB */}
          {activeTab === 'folios' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-3xl font-semibold">Folios &amp; Digital Invoices</h2>
                <p className="text-sm text-[#78818D] mt-1">
                  Transparent billing breakdown. Demonstration settlement tests the folio lifecycle without charging any real payment card.
                </p>
              </div>

              {invoices.length === 0 ? (
                <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-8 text-center">
                  <FileText className="w-8 h-8 text-[#C9A96E] mx-auto mb-2" />
                  <p className="text-sm text-[#78818D]">No guest folios yet. Confirming a stay generates an itemized digital invoice.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {invoices.map((inv) => {
                    const propName = properties.find((p) => p.id === inv.propertyId)?.name;
                    return (
                      <div
                        key={inv.id}
                        className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#78818D]">
                            <span className="font-semibold text-[#182333] dark:text-white">{inv.invoiceNumber}</span>
                            <span>·</span>
                            <span>{propName || inv.propertyId}</span>
                            <span>·</span>
                            <span className={inv.paymentStatus === 'unpaid' ? 'text-[#E4A13A]' : 'text-[#23865B]'}>
                              {inv.paymentStatus === 'demo_paid' ? 'DEMONSTRATION SETTLED' : inv.paymentStatus.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm text-[#78818D] tabular-nums">
                            Subtotal {formatMoney(inv.subtotal, inv.currency)} + Tax {formatMoney(inv.taxAmount, inv.currency)} ={' '}
                            <strong className="text-[#182333] dark:text-white">{formatMoney(inv.totalAmount, inv.currency)}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadInvoicePdf(inv, propName)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-medium cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download PDF
                          </button>
                          {inv.paymentStatus === 'unpaid' && (
                            <button
                              type="button"
                              onClick={() => void handleSettleDemo(inv)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Demonstration Settlement
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* CONCIERGE AI TAB */}
          {activeTab === 'concierge' && (
            <div className="max-w-3xl bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col h-[560px]">
              <div className="px-6 py-4 border-b border-[#14243A]/10 dark:border-white/10 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl font-semibold">Guestora AI Concierge</h2>
                  <p className="text-xs text-[#78818D]">
                    Multilingual itinerary, dining, and stay assistance · Advisory only
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-[#C9A96E]" />
              </div>

              <div className="flex-1 p-6 space-y-4 overflow-y-auto">
                {chatMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[#14243A] text-white'
                          : 'bg-[#F8F7F3] dark:bg-[#0B131E] text-[#182333] dark:text-[#F4F3EE] border border-[#14243A]/10 dark:border-white/10'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {chatBusy && (
                  <p className="text-xs text-[#78818D]">Guestora Concierge is composing a reply...</p>
                )}
              </div>

              <form
                onSubmit={(e) => void handleSendConcierge(e)}
                className="p-4 border-t border-[#14243A]/10 dark:border-white/10 flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about check-in timing, private transfers, or dining pairings..."
                  className="flex-1 px-4 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                />
                <button
                  type="submit"
                  disabled={chatBusy || !chatInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>
          )}

          {/* ACCOUNT TAB */}
          {activeTab === 'account' && (
            <AccountSettingsPanel
              authUser={authUser}
              userAccount={userAccount}
              language={language}
              onLanguageChange={onLanguageChange}
              onSignOut={onSignOut}
            />
          )}
        </main>
      </div>

      {/* Android-First Fixed Bottom Navigation (Mobile <= md, respects 15% sticky height cap) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#142033]/95 backdrop-blur-md border-t border-[#14243A]/10 dark:border-white/10 grid grid-cols-5 h-16">
        {(
          [
            { id: 'overview', label: 'Home', icon: Home },
            { id: 'stays', label: 'Stays', icon: Building2 },
            { id: 'services', label: 'Services', icon: Wrench },
            { id: 'dining', label: 'Dining', icon: Utensils },
            { id: 'concierge', label: 'Concierge', icon: Compass },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                active ? 'text-[#14243A] dark:text-[#C9A96E] font-semibold' : 'text-[#78818D]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
