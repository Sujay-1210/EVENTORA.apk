import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Moon,
  Plus,
  QrCode,
  Sparkles,
  Sun,
  Ticket,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import { DEPARTMENTS, formatMoney, GENERATED_IMAGES } from '../data/catalog';
import {
  createHospitalityEvent,
  createOrganisation,
  createProperty,
  createRoom,
  createStaffMember,
  createStaffTask,
  processReservationCheckIn,
  processReservationCheckOut,
  updateDiningOrderStatus,
  updateRoomOperationalStatus,
  updateServiceRequestStatus,
  updateStaffTaskStatus,
  verifyEventTicketCheckIn,
} from '../services/firestoreService';
import type {
  DiningOrder,
  EventTicket,
  HospitalityEvent,
  HousekeepingStatus,
  Invoice,
  Organisation,
  Property,
  Reservation,
  Room,
  RoomStatus,
  ServiceRequest,
  StaffMember,
  StaffTask,
  SupportedLanguage,
  UserAccount,
} from '../types/hospitality';
import { AccountSettingsPanel } from './AccountSettingsPanel';
import { apiUrl } from '../utils/api';
import { downloadOperationalPdfReport, downloadServerCsvReport } from './PdfReportTools';
import { PWAInstallButton } from './PwaControls';
import { QrScannerModal } from './QrScannerModal';

type OpsTab =
  | 'dashboard'
  | 'organisations'
  | 'rooms'
  | 'frontdesk'
  | 'events'
  | 'staff'
  | 'reports'
  | 'account';

interface OperationsWorkspaceProps {
  authUser: User;
  userAccount: UserAccount;
  isAdmin: boolean;
  organisations: Organisation[];
  properties: Property[];
  rooms: Room[];
  reservations: Reservation[];
  events: HospitalityEvent[];
  tickets: EventTicket[];
  serviceRequests: ServiceRequest[];
  diningOrders: DiningOrder[];
  staffMembers: StaffMember[];
  staffTasks: StaffTask[];
  invoices: Invoice[];
  language: SupportedLanguage;
  darkMode: boolean;
  onToggleDark: () => void;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onSwitchToGuestora: () => void;
  onBackToShowcase: () => void;
  onSignOut: () => Promise<void>;
}

export const OperationsWorkspace: React.FC<OperationsWorkspaceProps> = ({
  authUser,
  userAccount,
  isAdmin,
  organisations,
  properties,
  rooms,
  reservations,
  events,
  tickets,
  serviceRequests,
  diningOrders,
  staffMembers,
  staffTasks,
  invoices,
  language,
  darkMode,
  onToggleDark,
  onLanguageChange,
  onSwitchToGuestora,
  onBackToShowcase,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<OpsTab>('dashboard');
  const [perspective, setPerspective] = useState<'admin' | 'owner' | 'property' | 'staff'>(
    isAdmin ? 'admin' : organisations.length > 0 ? 'owner' : 'staff'
  );
  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month'>('month');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [scannerMode, setScannerMode] = useState<'reservation' | 'event' | null>(null);

  // AI Insights
  const [aiQuery, setAiQuery] = useState('Summarize occupancy, pending service requests, and top operational priorities.');
  const [aiInsight, setAiInsight] = useState<string>('');
  const [aiBusy, setAiBusy] = useState(false);

  // Organisation & Property Creation
  const [orgName, setOrgName] = useState('');
  const [orgCountry, setOrgCountry] = useState('Switzerland');
  const [orgCurrency, setOrgCurrency] = useState('USD');

  const [propOrgId, setPropOrgId] = useState(organisations[0]?.id || '');
  const [propName, setPropName] = useState('');
  const [propType, setPropType] = useState<Property['type']>('hotel');
  const [propCity, setPropCity] = useState('');
  const [propCountry, setPropCountry] = useState('');
  const [propRate, setPropRate] = useState(550);

  // Room Creation
  const [roomPropId, setRoomPropId] = useState(properties[0]?.id || '');
  const [roomNumber, setRoomNumber] = useState('');
  const [roomFloor, setRoomFloor] = useState(2);
  const [roomCategory, setRoomCategory] = useState('Deluxe Terrace Suite');
  const [roomRate, setRoomRate] = useState(650);

  // Event Creation
  const [evtPropId, setEvtPropId] = useState(properties[0]?.id || '');
  const [evtTitle, setEvtTitle] = useState('');
  const [evtCategory, setEvtCategory] = useState('Executive Summit');
  const [evtVenue, setEvtVenue] = useState('Grand Ballroom');
  const [evtDate, setEvtDate] = useState('2026-12-22');
  const [evtCap, setEvtCap] = useState(120);
  const [evtPrice, setEvtPrice] = useState(240);

  // Staff & Task Creation
  const [stfName, setStfName] = useState('');
  const [stfEmail, setStfEmail] = useState('');
  const [stfDept, setStfDept] = useState<StaffMember['department']>('Reception');
  const [stfDesignation, setStfDesignation] = useState('Concierge Specialist');
  const [stfShift, setStfShift] = useState('08:00–16:00');

  const [tskTitle, setTskTitle] = useState('');
  const [tskDept, setTskDept] = useState('Housekeeping');
  const [tskAssignee, setTskAssignee] = useState('Elena Rossi');
  const [tskPriority, setTskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => setBanner(null), 5000);
  };

  const ownedProperties = useMemo(
    () => (isAdmin ? properties : properties.filter((p) => p.ownerId === authUser.uid)),
    [properties, isAdmin, authUser.uid]
  );

  const filteredRooms = useMemo(
    () => rooms.filter((r) => propertyFilter === 'all' || r.propertyId === propertyFilter),
    [rooms, propertyFilter]
  );

  const filteredReservations = useMemo(
    () => reservations.filter((r) => propertyFilter === 'all' || r.propertyId === propertyFilter),
    [reservations, propertyFilter]
  );

  const occupiedCount = filteredRooms.filter((r) => r.status === 'occupied').length;
  const availableCount = filteredRooms.filter((r) => r.status === 'available').length;
  const occupancyPct = filteredRooms.length > 0 ? Math.round((occupiedCount / filteredRooms.length) * 100) : 0;
  const totalRevenue = invoices.reduce((sum, i) => sum + (i.totalAmount || 0), 0);
  const openServices = serviceRequests.filter((s) => s.status !== 'completed').length;

  const occupancySeries = useMemo(() => {
    const base = dateFilter === 'today' ? ['08:00', '12:00', '16:00', '20:00'] : dateFilter === 'week' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['W1', 'W2', 'W3', 'W4'];
    return base.map((label, idx) => ({
      period: label,
      occupancy: Math.min(100, Math.max(42, occupancyPct + ((idx * 7) % 24))),
      revenue: Math.round((totalRevenue || 18400) / base.length + idx * 1450),
    }));
  }, [dateFilter, occupancyPct, totalRevenue]);

  const deptChartData = useMemo(
    () =>
      DEPARTMENTS.slice(0, 6).map((dept) => ({
        department: dept.slice(0, 10),
        staff: staffMembers.filter((s) => s.department === dept).length,
        tasks: staffTasks.filter((t) => t.department === dept).length,
      })),
    [staffMembers, staffTasks]
  );

  const handleRunAiInsights = async () => {
    setAiBusy(true);
    try {
      const summary = `Organisations: ${organisations.length}, Properties: ${ownedProperties.length}, Total Rooms: ${filteredRooms.length}, Occupied: ${occupiedCount} (${occupancyPct}%), Reservations: ${filteredReservations.length}, Open Service Requests: ${openServices}, Dining Orders: ${diningOrders.length}, Events: ${events.length}, Total Billed Volume: $${totalRevenue}`;
      const res = await fetch(apiUrl('/api/ai/insights'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: aiQuery,
          metricsSummary: summary,
          role: perspective,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'AI insights unavailable.');
        return;
      }
      setAiInsight(data.insight || '');
    } catch {
      notify('err', 'Failed to reach AI insights endpoint.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleVerifyScannedQr = async (code: string): Promise<{ ok: boolean; message: string }> => {
    if (scannerMode === 'reservation') {
      const match = reservations.find(
        (r) =>
          r.bookingRef.toLowerCase() === code.toLowerCase() ||
          r.qrToken.toLowerCase() === code.toLowerCase()
      );
      if (!match) {
        return { ok: false, message: `No active reservation matched "${code}".` };
      }
      if (match.status === 'checked_in') {
        return { ok: true, message: `${match.guestName} (${match.bookingRef}) is already checked in.` };
      }
      if (match.status === 'cancelled' || match.status === 'completed') {
        return { ok: false, message: `Reservation ${match.bookingRef} is ${match.status} and cannot be checked in.` };
      }
      const availRoom = rooms.find((rm) => rm.propertyId === match.propertyId && rm.status === 'available');
      await processReservationCheckIn(authUser, match, 'qr_scanner', availRoom);
      return {
        ok: true,
        message: `Checked in ${match.guestName} (${match.bookingRef})${availRoom ? ` into Room ${availRoom.roomNumber}` : ''}.`,
      };
    }

    const ticket = tickets.find((t) => t.qrCode.toLowerCase() === code.toLowerCase());
    if (!ticket) {
      return { ok: false, message: `No event ticket matched "${code}".` };
    }
    if (ticket.checkedIn) {
      return { ok: true, message: `Ticket for ${ticket.attendeeName} (${ticket.tier}) was already scanned.` };
    }
    await verifyEventTicketCheckIn(authUser, ticket);
    return {
      ok: true,
      message: `Admitted ${ticket.attendeeName} (${ticket.tier.toUpperCase()} pass) to ${ticket.eventTitle}.`,
    };
  };

  const navItems: { id: OpsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Executive KPI', icon: BarChart3 },
    { id: 'organisations', label: 'Orgs & Properties', icon: Building2 },
    { id: 'rooms', label: 'Room Matrix', icon: BedDouble },
    { id: 'frontdesk', label: 'Front Desk & QR', icon: CalendarCheck },
    { id: 'events', label: 'Event Venues', icon: Ticket },
    { id: 'staff', label: 'Staff & Dispatch', icon: Users },
    { id: 'reports', label: 'Reports & Export', icon: FileSpreadsheet },
    { id: 'account', label: 'Account & Audit', icon: UserCheck },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F3] dark:bg-[#0B131E] text-[#182333] dark:text-[#F4F3EE] flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#14243A] text-[#F8F7F3] border-r border-white/10 z-30">
        <div className="p-6 border-b border-white/10">
          <button
            type="button"
            onClick={onBackToShowcase}
            className="font-display text-2xl font-semibold tracking-tight text-left cursor-pointer"
          >
            EVENTORA
          </button>
          <p className="text-xs text-[#C9A96E] mt-0.5">Enterprise Hospitality Suite</p>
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
                  active ? 'bg-[#C9A96E] text-[#14243A]' : 'text-[#F8F7F3]/80 hover:bg-white/10 hover:text-white'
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
            onClick={onSwitchToGuestora}
            className="w-full px-3.5 py-2 rounded-lg border border-[#C9A96E]/50 text-xs font-medium text-[#C9A96E] hover:bg-[#C9A96E]/10 transition cursor-pointer"
          >
            Switch to Guestora View
          </button>
          <div className="flex items-center justify-between pt-1">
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

      {/* Main Content */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-12">
        <header className="sticky top-0 z-20 bg-[#F8F7F3]/92 dark:bg-[#0B131E]/92 backdrop-blur-md border-b border-[#14243A]/10 dark:border-white/10 px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs text-[#78818D] dark:text-[#9CA7B8] truncate">
              Operations / {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={perspective}
              onChange={(e) => setPerspective(e.target.value as 'admin' | 'owner' | 'property' | 'staff')}
              aria-label="Workspace perspective"
              className="px-2.5 py-1.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-white dark:bg-[#142033] text-xs font-medium"
            >
              {isAdmin && <option value="admin">Super Administrator</option>}
              <option value="owner">Organisation Owner</option>
              <option value="property">Property Administrator</option>
              <option value="staff">Staff Operations</option>
            </select>

            <button
              type="button"
              onClick={() => setScannerMode('reservation')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              Scan QR
            </button>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
          {banner && (
            <div
              role="status"
              className={`px-4 py-3 rounded-xl text-xs font-medium border ${
                banner.type === 'ok'
                  ? 'bg-[#23865B]/10 border-[#23865B]/30 text-[#23865B]'
                  : 'bg-[#D94B4B]/10 border-[#D94B4B]/30 text-[#D94B4B]'
              }`}
            >
              {banner.text}
            </div>
          )}

          {/* DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold">Hospitality Operations Overview</h1>
                  <p className="text-sm text-[#78818D]">
                    Real-time occupancy, arrivals, service queues, and revenue metrics across your authorised portfolio.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={propertyFilter}
                    onChange={(e) => setPropertyFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-white dark:bg-[#142033] text-xs font-medium"
                  >
                    <option value="all">All Properties ({ownedProperties.length})</option>
                    {ownedProperties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 p-1 bg-[#F1F2F4] dark:bg-[#142033] rounded-lg">
                    {(['today', 'week', 'month'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDateFilter(d)}
                        className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                          dateFilter === d ? 'bg-white dark:bg-[#0B131E] text-[#14243A] dark:text-white' : 'text-[#78818D]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Organisations & Properties', value: `${organisations.length} / ${ownedProperties.length}`, sub: 'Multi-tenant portfolio' },
                  { label: 'Room Occupancy', value: `${occupancyPct}%`, sub: `${occupiedCount} occupied · ${availableCount} available` },
                  { label: 'Active Reservations', value: filteredReservations.length, sub: `${filteredReservations.filter((r) => r.status === 'checked_in').length} checked in` },
                  { label: 'Total Folio Volume', value: formatMoney(totalRevenue), sub: `${openServices} open service requests` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-5"
                  >
                    <p className="text-xs text-[#78818D]">{kpi.label}</p>
                    <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{kpi.value}</p>
                    <p className="mt-1 text-xs text-[#78818D] tabular-nums">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-2xl font-semibold">Occupancy &amp; Revenue Trend</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={occupancySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#78818D33" />
                        <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="occupancy" stroke="#14243A" fill="#C9A96E" fillOpacity={0.35} name="Occupancy %" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-2xl font-semibold">Department Allocation</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={deptChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#78818D33" />
                        <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="staff" fill="#14243A" name="Staff" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="tasks" fill="#C9A96E" name="Tasks" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* AI Operations Insights */}
              <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">Executive AI Operations Analyst</h2>
                    <p className="text-xs text-[#78818D]">Natural-language briefing strictly scoped to your live operational metrics.</p>
                  </div>
                  <Sparkles className="w-5 h-5 text-[#C9A96E]" />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={aiQuery}
                    onChange={(e) => setAiQuery(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleRunAiInsights()}
                    className="px-5 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {aiBusy ? 'Analyzing...' : 'Generate Briefing'}
                  </button>
                </div>
                {aiInsight && (
                  <div className="p-4 rounded-xl bg-[#F8F7F3] dark:bg-[#0B131E] border border-[#14243A]/10 dark:border-white/10 text-sm whitespace-pre-wrap leading-relaxed">
                    {aiInsight}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ORGANISATIONS & PROPERTIES TAB */}
          {activeTab === 'organisations' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      const id = await createOrganisation(authUser, {
                        name: orgName,
                        country: orgCountry,
                        currency: orgCurrency,
                      });
                      setPropOrgId(id);
                      setOrgName('');
                      notify('ok', 'Hospitality organisation registered with isolated multi-tenant ownership.');
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Failed to create organisation.');
                    }
                  }}
                  className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-display text-2xl font-semibold">Register Organisation</h2>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Organisation Name (e.g., Aurelia Hospitality Group)"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={orgCountry}
                      onChange={(e) => setOrgCountry(e.target.value)}
                      placeholder="Country"
                      className="px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={orgCurrency}
                      onChange={(e) => setOrgCurrency(e.target.value)}
                      placeholder="Currency (USD, EUR, CHF)"
                      className="px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                  >
                    Create Organisation
                  </button>
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const targetOrg = propOrgId || organisations[0]?.id;
                    if (!targetOrg) {
                      notify('err', 'Register an organisation first.');
                      return;
                    }
                    try {
                      await createProperty(authUser, {
                        orgId: targetOrg,
                        name: propName,
                        type: propType,
                        city: propCity,
                        country: propCountry,
                        address: `${propCity}, ${propCountry}`,
                        description: 'Flagship international hospitality property managed on EVENTORA.',
                        baseRate: propRate,
                        currency: 'USD',
                        amenities: ['Digital QR Check-In', 'Concierge', 'Fine Dining'],
                        imageUrl: propType === 'resort' ? GENERATED_IMAGES.heroResort : propType === 'event_venue' ? GENERATED_IMAGES.galaBallroom : GENERATED_IMAGES.urbanFlagship,
                      });
                      setPropName('');
                      setPropCity('');
                      setPropCountry('');
                      notify('ok', 'Property added to your organisation.');
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Failed to create property.');
                    }
                  }}
                  className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-display text-2xl font-semibold">Add Property or Venue</h2>
                  <select
                    value={propOrgId || organisations[0]?.id || ''}
                    onChange={(e) => setPropOrgId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  >
                    {organisations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={propName}
                    onChange={(e) => setPropName(e.target.value)}
                    placeholder="Property Name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={propType}
                      onChange={(e) => setPropType(e.target.value as Property['type'])}
                      className="px-3 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    >
                      <option value="hotel">Hotel</option>
                      <option value="resort">Resort</option>
                      <option value="event_venue">Event Venue</option>
                    </select>
                    <input
                      type="number"
                      value={propRate}
                      onChange={(e) => setPropRate(Number(e.target.value))}
                      placeholder="Base Rate"
                      className="px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm font-mono-tabular"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={propCity}
                      onChange={(e) => setPropCity(e.target.value)}
                      placeholder="City"
                      className="px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={propCountry}
                      onChange={(e) => setPropCountry(e.target.value)}
                      placeholder="Country"
                      className="px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#C9A96E] text-[#14243A] text-xs font-semibold cursor-pointer"
                  >
                    Register Property
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-2xl font-semibold">Authorised Organisations &amp; Properties</h2>
                  <div className="space-y-3">
                    {organisations.map((org) => (
                      <div key={org.id} className="border border-[#14243A]/12 dark:border-white/12 rounded-xl p-4">
                        <div className="flex items-center justify-between text-xs text-[#78818D]">
                          <span>{org.country} · {org.currency}</span>
                          <span className="uppercase text-[#23865B] font-semibold">{org.status}</span>
                        </div>
                        <p className="font-display text-xl font-semibold mt-1">{org.name}</p>
                        <p className="text-xs text-[#78818D] mt-1">
                          {ownedProperties.filter((p) => p.orgId === org.id).length} connected property/properties
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ROOM MATRIX TAB */}
          {activeTab === 'rooms' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetProp = ownedProperties.find((p) => p.id === (roomPropId || ownedProperties[0]?.id));
                  if (!targetProp) {
                    notify('err', 'Select an owned property first.');
                    return;
                  }
                  try {
                    await createRoom(authUser, {
                      orgId: targetProp.orgId,
                      propertyId: targetProp.id,
                      roomNumber,
                      floor: roomFloor,
                      category: roomCategory,
                      ratePerNight: roomRate,
                      currency: targetProp.currency || 'USD',
                      capacity: 2,
                    });
                    setRoomNumber('');
                    notify('ok', `Room ${roomNumber} added to inventory.`);
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Unable to add room.');
                  }
                }}
                className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#78818D] mb-1">Property</label>
                  <select
                    value={roomPropId || ownedProperties[0]?.id || ''}
                    onChange={(e) => setRoomPropId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                  >
                    {ownedProperties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#78818D] mb-1">Room #</label>
                  <input
                    type="text"
                    required
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="502"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#78818D] mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={roomCategory}
                    onChange={(e) => setRoomCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#78818D] mb-1">Nightly Rate</label>
                  <input
                    type="number"
                    value={roomRate}
                    onChange={(e) => setRoomRate(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 py-2 px-4 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Room
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredRooms.map((rm) => {
                  const propName = properties.find((p) => p.id === rm.propertyId)?.name || rm.propertyId;
                  return (
                    <div
                      key={rm.id}
                      className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-lg font-semibold">Room {rm.roomNumber}</span>
                        <span className="text-xs font-semibold uppercase text-[#C9A96E]">
                          {rm.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-[#78818D]">
                        {propName} · {rm.category} · {formatMoney(rm.ratePerNight, rm.currency)}/nt
                      </p>
                      <p className="text-xs text-[#78818D]">
                        Housekeeping: <strong className="text-[#182333] dark:text-white capitalize">{rm.housekeepingStatus}</strong>
                        {rm.currentGuestName ? ` · Guest: ${rm.currentGuestName}` : ''}
                      </p>

                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <select
                          value={rm.status}
                          onChange={(e) =>
                            void updateRoomOperationalStatus(
                              authUser,
                              rm.id,
                              e.target.value as RoomStatus,
                              rm.housekeepingStatus,
                              rm.currentGuestName
                            )
                          }
                          aria-label={`Status for room ${rm.roomNumber}`}
                          className="px-2.5 py-1.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                        >
                          <option value="available">Available</option>
                          <option value="reserved">Reserved</option>
                          <option value="occupied">Occupied</option>
                          <option value="cleaning">Cleaning</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="out_of_service">Out of Service</option>
                        </select>
                        <select
                          value={rm.housekeepingStatus}
                          onChange={(e) =>
                            void updateRoomOperationalStatus(
                              authUser,
                              rm.id,
                              rm.status,
                              e.target.value as HousekeepingStatus,
                              rm.currentGuestName
                            )
                          }
                          aria-label={`Housekeeping for room ${rm.roomNumber}`}
                          className="px-2.5 py-1.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                        >
                          <option value="clean">Clean</option>
                          <option value="dirty">Dirty</option>
                          <option value="inspecting">Inspecting</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* FRONT DESK & QR TAB */}
          {activeTab === 'frontdesk' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-semibold">Front Desk Arrivals &amp; Departures</h2>
                  <p className="text-sm text-[#78818D]">Verify guest QR passes, assign rooms, and confirm check-outs.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setScannerMode('reservation')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  Launch Front Desk QR Scanner
                </button>
              </div>

              <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#14243A]/10 dark:border-white/10 text-xs text-[#78818D]">
                      <th className="py-3.5 px-4">Booking Ref</th>
                      <th className="py-3.5 px-4">Guest</th>
                      <th className="py-3.5 px-4">Property / Room</th>
                      <th className="py-3.5 px-4">Dates</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14243A]/10 dark:divide-white/10">
                    {filteredReservations.map((res) => {
                      const availRoom = rooms.find((rm) => rm.propertyId === res.propertyId && rm.status === 'available');
                      return (
                        <tr key={res.id} className="hover:bg-[#F8F7F3]/70 dark:hover:bg-white/5">
                          <td className="py-3 px-4 font-mono-tabular text-xs font-semibold">{res.bookingRef}</td>
                          <td className="py-3 px-4">{res.guestName}</td>
                          <td className="py-3 px-4 text-xs text-[#78818D]">
                            {res.propertyName} · Room {res.roomNumber || 'Unassigned'}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs">
                            {res.checkInDate} → {res.checkOutDate}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold uppercase">{res.status.replace('_', ' ')}</td>
                          <td className="py-3 px-4 text-right space-x-2">
                            {res.status === 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => void processReservationCheckIn(authUser, res, 'front_desk', availRoom)}
                                className="px-3 py-1.5 rounded-lg bg-[#23865B] text-white text-xs font-medium cursor-pointer"
                              >
                                Check In
                              </button>
                            )}
                            {res.status === 'checked_in' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const rm = rooms.find((r) => r.id === res.roomId);
                                  void processReservationCheckOut(authUser, res, rm);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium cursor-pointer"
                              >
                                Check Out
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
          )}

          {/* EVENTS TAB */}
          {activeTab === 'events' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-display text-3xl font-semibold">Event Venue &amp; Attendance Operations</h2>
                <button
                  type="button"
                  onClick={() => setScannerMode('event')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  Scan Event Ticket QR
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const prop = ownedProperties.find((p) => p.id === (evtPropId || ownedProperties[0]?.id));
                    if (!prop) return;
                    try {
                      await createHospitalityEvent(authUser, {
                        property: prop,
                        title: evtTitle,
                        category: evtCategory,
                        venueName: evtVenue,
                        date: evtDate,
                        startTime: '09:00',
                        endTime: '18:00',
                        capacity: evtCap,
                        ticketPrice: evtPrice,
                      });
                      setEvtTitle('');
                      notify('ok', 'Hospitality event published.');
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Unable to create event.');
                    }
                  }}
                  className="lg:col-span-4 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-3"
                >
                  <h3 className="font-display text-2xl font-semibold">Schedule Event</h3>
                  <select
                    value={evtPropId || ownedProperties[0]?.id || ''}
                    onChange={(e) => setEvtPropId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  >
                    {ownedProperties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={evtTitle}
                    onChange={(e) => setEvtTitle(e.target.value)}
                    placeholder="Event Title"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={evtVenue}
                    onChange={(e) => setEvtVenue(e.target.value)}
                    placeholder="Venue Hall"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={evtCategory}
                      onChange={(e) => setEvtCategory(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                    />
                    <input
                      type="date"
                      value={evtDate}
                      onChange={(e) => setEvtDate(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={evtCap}
                      onChange={(e) => setEvtCap(Number(e.target.value))}
                      placeholder="Capacity"
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                    />
                    <input
                      type="number"
                      value={evtPrice}
                      onChange={(e) => setEvtPrice(Number(e.target.value))}
                      placeholder="Ticket Price"
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs font-mono-tabular"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                  >
                    Create Event
                  </button>
                </form>

                <div className="lg:col-span-8 space-y-4">
                  {events.map((evt) => (
                    <div
                      key={evt.id}
                      className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-[#78818D] tabular-nums">
                          {evt.date} · {evt.venueName} · {evt.category}
                        </p>
                        <h3 className="font-display text-2xl font-semibold mt-0.5">{evt.title}</h3>
                        <p className="text-xs text-[#78818D] mt-1 tabular-nums">
                          Registered: {evt.registeredCount} / {evt.capacity} · Checked-In Attendance: {evt.attendedCount}
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatMoney(evt.ticketPrice, evt.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STAFF & DISPATCH TAB */}
          {activeTab === 'staff' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Register Staff */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const prop = ownedProperties[0];
                    if (!prop) return;
                    try {
                      await createStaffMember(authUser, {
                        property: prop,
                        fullName: stfName,
                        email: stfEmail,
                        department: stfDept,
                        designation: stfDesignation,
                        shift: stfShift,
                      });
                      setStfName('');
                      setStfEmail('');
                      notify('ok', 'Staff member added to department roster.');
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Unable to add staff.');
                    }
                  }}
                  className="lg:col-span-5 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-3"
                >
                  <h3 className="font-display text-2xl font-semibold">Register Employee</h3>
                  <input
                    type="text"
                    required
                    value={stfName}
                    onChange={(e) => setStfName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={stfEmail}
                    onChange={(e) => setStfEmail(e.target.value)}
                    placeholder="Work Email"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={stfDept}
                      onChange={(e) => setStfDept(e.target.value as StaffMember['department'])}
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={stfShift}
                      onChange={(e) => setStfShift(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={stfDesignation}
                    onChange={(e) => setStfDesignation(e.target.value)}
                    placeholder="Designation"
                    className="w-full px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                  >
                    Add Staff Member
                  </button>
                </form>

                {/* Assign Task */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const prop = ownedProperties[0];
                    if (!prop) return;
                    try {
                      await createStaffTask(authUser, {
                        property: prop,
                        department: tskDept,
                        title: tskTitle,
                        assigneeName: tskAssignee,
                        priority: tskPriority,
                        dueDate: '2026-12-01',
                      });
                      setTskTitle('');
                      notify('ok', 'Operational task assigned.');
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Unable to assign task.');
                    }
                  }}
                  className="lg:col-span-7 bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-display text-2xl font-semibold">Assign Department Task</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={tskDept}
                      onChange={(e) => setTskDept(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={tskAssignee}
                      onChange={(e) => setTskAssignee(e.target.value)}
                      placeholder="Assignee"
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                    />
                    <select
                      value={tskPriority}
                      onChange={(e) => setTskPriority(e.target.value as 'low' | 'medium' | 'high')}
                      className="px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-xs"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={tskTitle}
                      onChange={(e) => setTskTitle(e.target.value)}
                      placeholder="Task description (e.g., Prepare VIP welcome amenities for Suite 204)"
                      className="flex-1 px-3 py-2 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#C9A96E] text-[#14243A] text-xs font-semibold cursor-pointer"
                    >
                      Assign
                    </button>
                  </div>

                  <div className="divide-y divide-[#14243A]/10 dark:divide-white/10 pt-2">
                    {staffTasks.map((task) => (
                      <div key={task.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-medium text-sm">{task.title}</p>
                          <p className="text-[#78818D]">
                            {task.department} · {task.assigneeName} · {task.priority}
                          </p>
                        </div>
                        <select
                          value={task.status}
                          onChange={(e) => void updateStaffTaskStatus(task.id, e.target.value as StaffTask['status'])}
                          className="px-2.5 py-1 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E]"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </form>
              </div>

              {/* Guest Service & Kitchen Dispatch Queues */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-2xl font-semibold flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-[#C9A96E]" />
                    Guest Service Requests Queue
                  </h3>
                  {serviceRequests.length === 0 ? (
                    <p className="text-sm text-[#78818D]">No active guest service requests.</p>
                  ) : (
                    <div className="divide-y divide-[#14243A]/10 dark:divide-white/10">
                      {serviceRequests.map((req) => (
                        <div key={req.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <p className="text-sm font-medium">{req.title}</p>
                            <p className="text-[#78818D]">
                              Room {req.roomNumber} · {req.guestName} · {req.category}
                            </p>
                          </div>
                          <select
                            value={req.status}
                            disabled={req.status === 'completed'}
                            onChange={(e) =>
                              void updateServiceRequestStatus(
                                req.id,
                                e.target.value as ServiceRequest['status'],
                                staffMembers[0]?.fullName || 'Duty Manager'
                              )
                            }
                            className="px-2.5 py-1 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E]"
                          >
                            <option value="pending">Pending</option>
                            <option value="assigned">Assigned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-2xl font-semibold flex items-center gap-2">
                    <Utensils className="w-5 h-5 text-[#C9A96E]" />
                    Kitchen &amp; Dining Orders
                  </h3>
                  {diningOrders.length === 0 ? (
                    <p className="text-sm text-[#78818D]">No active kitchen orders or table bookings.</p>
                  ) : (
                    <div className="divide-y divide-[#14243A]/10 dark:divide-white/10">
                      {diningOrders.map((ord) => (
                        <div key={ord.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <p className="text-sm font-medium">{ord.itemsSummary}</p>
                            <p className="text-[#78818D]">
                              {ord.roomOrTable} · {ord.guestName} · {ord.orderType.replace('_', ' ')}
                            </p>
                          </div>
                          <select
                            value={ord.status}
                            disabled={ord.status === 'completed' || ord.status === 'cancelled'}
                            onChange={(e) =>
                              void updateDiningOrderStatus(ord.id, e.target.value as DiningOrder['status'])
                            }
                            className="px-2.5 py-1 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E]"
                          >
                            <option value="pending">Pending</option>
                            <option value="preparing">Preparing</option>
                            <option value="served">Served</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* REPORTS & EXPORTS TAB */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-3xl font-semibold">Hospitality Reports &amp; Exports</h2>
                <p className="text-sm text-[#78818D] mt-1">
                  Download formatted PDF briefings or server-generated RFC-4180 CSV datasets for external BI and Excel analysis.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  {
                    title: 'Reservation & Arrival Report',
                    count: reservations.length,
                    headers: ['Booking Ref', 'Guest', 'Property', 'Check-In', 'Check-Out', 'Status', 'Total'],
                    rows: reservations.map((r) => [r.bookingRef, r.guestName, r.propertyName, r.checkInDate, r.checkOutDate, r.status, r.totalAmount]),
                  },
                  {
                    title: 'Room Occupancy & Housekeeping',
                    count: rooms.length,
                    headers: ['Room', 'Category', 'Status', 'Housekeeping', 'Rate', 'Guest'],
                    rows: rooms.map((r) => [r.roomNumber, r.category, r.status, r.housekeepingStatus, r.ratePerNight, r.currentGuestName || '-']),
                  },
                  {
                    title: 'Folios & Payment Ledger',
                    count: invoices.length,
                    headers: ['Invoice', 'Guest', 'Subtotal', 'Tax', 'Total', 'Status', 'Mode'],
                    rows: invoices.map((i) => [i.invoiceNumber, i.guestName, i.subtotal, i.taxAmount, i.totalAmount, i.paymentStatus, i.paymentMode]),
                  },
                  {
                    title: 'Event & Attendance Report',
                    count: events.length,
                    headers: ['Event', 'Venue', 'Date', 'Capacity', 'Registered', 'Attended', 'Price'],
                    rows: events.map((e) => [e.title, e.venueName, e.date, e.capacity, e.registeredCount, e.attendedCount, e.ticketPrice]),
                  },
                  {
                    title: 'Staff & Department Roster',
                    count: staffMembers.length,
                    headers: ['Name', 'Department', 'Designation', 'Shift', 'Attendance'],
                    rows: staffMembers.map((s) => [s.fullName, s.department, s.designation, s.shift, s.attendanceStatus]),
                  },
                  {
                    title: 'Service Request SLA Report',
                    count: serviceRequests.length,
                    headers: ['Category', 'Title', 'Room', 'Priority', 'Status', 'Assignee'],
                    rows: serviceRequests.map((s) => [s.category, s.title, s.roomNumber, s.priority, s.status, s.assignedStaffName || '-']),
                  },
                ].map((rep) => (
                  <div
                    key={rep.title}
                    className="bg-white dark:bg-[#142033] border border-[#14243A]/10 dark:border-white/10 rounded-2xl p-6 flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <p className="text-xs text-[#78818D] tabular-nums">{rep.count} live records</p>
                      <h3 className="font-display text-2xl font-semibold mt-1">{rep.title}</h3>
                    </div>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => downloadOperationalPdfReport(rep.title, rep.headers, rep.rows)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadServerCsvReport(rep.title.toLowerCase().replace(/\s+/g, '_'), rep.headers, rep.rows)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-semibold cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    </div>
                  </div>
                ))}
              </div>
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

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#142033]/95 backdrop-blur-md border-t border-[#14243A]/10 dark:border-white/10 grid grid-cols-5 h-16">
        {(
          [
            { id: 'dashboard', label: 'KPI', icon: BarChart3 },
            { id: 'rooms', label: 'Rooms', icon: BedDouble },
            { id: 'frontdesk', label: 'Desk', icon: CalendarCheck },
            { id: 'staff', label: 'Staff', icon: Users },
            { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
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

      {/* Camera QR Scanner Modal */}
      <QrScannerModal
        open={scannerMode !== null}
        onClose={() => setScannerMode(null)}
        title={scannerMode === 'event' ? 'Event Gate QR Verification' : 'Front Desk QR Check-In Scanner'}
        subtitle={
          scannerMode === 'event'
            ? 'Scan a delegate QR pass or enter ticket code'
            : 'Scan Guestora QR pass or enter Booking Reference (EVT-...)'
        }
        onVerifyCode={handleVerifyScannedQr}
      />
    </div>
  );
};
