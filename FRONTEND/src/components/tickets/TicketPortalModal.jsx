import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
  useWindowDimensions
} from 'react-native';
import { X, Search, ChevronDown, ChevronLeft, ChevronRight, Eye, RotateCw, ZoomIn, ZoomOut, FileText } from 'lucide-react';
import { DEFAULT_BRAND } from '../../constants/branding';
import { RADIUS } from '../../styles/themeStyles';
import { fetchReceiptImageWithCache, getCachedReceiptImage } from '../../services/imageService';

function localTodayYMD() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatConfirmationMessage(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  return text
    .replace(/^Ticket\s+TKT-[A-Z0-9-]+\s*\(([^)]+)\)\s+has been verified, approved, and stored in the database\./i, '$1 approved and saved.')
    .replace(/^Ticket\s+TKT-[A-Z0-9-]+\s*\(([^)]+)\)\s+was reviewed and declined\.\s*No data was stored\./i, '$1 declined.')
    .replace(/\bAdmin note:\s*/gi, 'Note: ');
}

const CALENDAR_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const CALENDAR_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function DateCalendarDropdown({
  value,
  onChange,
  ticketDatesSet,
  selectStyle,
  isLight,
  isPhone,
  bgCard,
  borderCol,
  textMain,
  textMuted,
  accentColor,
  labelFormatter
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const now = new Date();
  const initialParts = /^\d{4}-\d{2}-\d{2}$/.test(value || '')
    ? value.split('-').map(Number)
    : [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const [viewYear, setViewYear] = useState(initialParts[0]);
  const [viewMonth, setViewMonth] = useState(initialParts[1] - 1);

  useEffect(() => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [value]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const onPointerDown = (e) => {
      const el = wrapRef.current;
      if (el && typeof el.contains === 'function' && el.contains(e.target)) return;
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, ymd });
  }

  const shiftMonth = (delta) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    else if (m > 11) { m = 0; y += 1; }
    setViewMonth(m);
    setViewYear(y);
  };

  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const displayLabel = value ? labelFormatter(value) : 'All Dates';

  return (
    <View ref={wrapRef} style={{ position: 'relative', zIndex: 80, width: isPhone ? '100%' : undefined }}>
      <TouchableOpacity
        onPress={() => setOpen(o => !o)}
        accessibilityRole="button"
        accessibilityLabel="Filter by date"
        accessibilityState={{ expanded: open }}
        style={{
          height: selectStyle.height,
          borderRadius: selectStyle.borderRadius,
          borderWidth: 1,
          borderColor: value ? accentColor : borderCol,
          backgroundColor: bgCard,
          paddingHorizontal: 10,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minWidth: 122
        }}
      >
        <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '600', color: value ? accentColor : textMain }}>
          {displayLabel}
        </Text>
        <ChevronDown size={13} color={value ? accentColor : textMuted} />
      </TouchableOpacity>

      {open && (
        <View style={{
          position: 'absolute',
          top: 42,
          right: isPhone ? undefined : 0,
          left: isPhone ? 0 : undefined,
          width: isPhone ? '100%' : 248,
          maxWidth: 280,
          minWidth: 232,
          backgroundColor: bgCard,
          borderWidth: 1,
          borderColor: borderCol,
          borderRadius: 10,
          padding: 10,
          gap: 8,
          shadowColor: '#000',
          shadowOpacity: 0.16,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          zIndex: 120
        }}>
          {/* Month & Year Chooser Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
            <TouchableOpacity
              onPress={() => shiftMonth(-1)}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 1, borderColor: borderCol, alignItems: 'center', justifyContent: 'center' }}
            >
              <ChevronLeft size={14} color={textMain} />
            </TouchableOpacity>

            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <select
                value={viewMonth}
                onChange={e => setViewMonth(Number(e.target.value))}
                aria-label="Choose month"
                style={{
                  border: `1px solid ${borderCol}`,
                  borderRadius: 6,
                  padding: '3px 6px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  backgroundColor: bgCard,
                  color: textMain,
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {CALENDAR_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx}>{mName.slice(0, 3)}</option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={e => setViewYear(Number(e.target.value))}
                aria-label="Choose year"
                style={{
                  border: `1px solid ${borderCol}`,
                  borderRadius: 6,
                  padding: '3px 6px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  backgroundColor: bgCard,
                  color: textMain,
                  cursor: 'pointer',
                  outline: 'none'
                }}
              >
                {[viewYear - 2, viewYear - 1, viewYear, viewYear + 1].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </View>

            <TouchableOpacity
              onPress={() => shiftMonth(1)}
              accessibilityRole="button"
              accessibilityLabel="Next month"
              style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 1, borderColor: borderCol, alignItems: 'center', justifyContent: 'center' }}
            >
              <ChevronRight size={14} color={textMain} />
            </TouchableOpacity>
          </View>

          {/* Weekday Headers */}
          <View style={{ flexDirection: 'row' }}>
            {CALENDAR_WEEKDAYS.map(wd => (
              <Text key={wd} style={{ flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700', color: textMuted }}>
                {wd}
              </Text>
            ))}
          </View>

          {/* All Dates of the Month */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((cell, idx) => {
              if (!cell) {
                return <View key={`empty-${idx}`} style={{ width: '14.285%', height: 28 }} />;
              }
              const isSelected = value === cell.ymd;
              const isToday = todayYmd === cell.ymd;
              const hasTickets = ticketDatesSet.has(cell.ymd);
              return (
                <TouchableOpacity
                  key={cell.ymd}
                  onPress={() => { onChange(isSelected ? '' : cell.ymd); setOpen(false); }}
                  accessibilityRole="button"
                  accessibilityLabel={labelFormatter(cell.ymd)}
                  style={{
                    width: '14.285%',
                    height: 28,
                    borderRadius: 6,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? accentColor : (isToday ? (isLight ? '#f1f5f9' : '#334155') : 'transparent')
                  }}
                >
                  <Text style={{
                    fontSize: 11.5,
                    fontWeight: isSelected || isToday ? '700' : '500',
                    fontVariant: ['tabular-nums'],
                    color: isSelected ? '#ffffff' : textMain
                  }}>
                    {cell.day}
                  </Text>
                  {hasTickets && (
                    <View style={{
                      width: 3.5,
                      height: 3.5,
                      borderRadius: 9999,
                      backgroundColor: isSelected ? '#ffffff' : accentColor,
                      marginTop: 1
                    }} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Quick Actions */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: borderCol, paddingTop: 6 }}>
            <TouchableOpacity
              onPress={() => { onChange(''); setOpen(false); }}
              style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted }}>All Dates</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { onChange(todayYmd); setOpen(false); }}
              style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: accentColor }}>Today</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const TICKET_TYPES = [
  { key: 'sales', label: 'Sales' },
  { key: 'income', label: 'Income' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'consumables', label: 'Consumables' },
  { key: 'vouchers', label: 'Vouchers' },
  { key: 'insurance', label: 'Insurance' }
];
const CREATE_TICKET_TYPES = TICKET_TYPES.filter(tt => ['sales', 'income', 'expenses'].includes(tt.key));

const OUTCOME_TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'declined', label: 'Declined' }
];

function getTicketOutcome(t) {
  if (t.status === 'pending') return 'pending';
  if (t.status === 'approved') return 'approved';
  if (t.status === 'rejected') return 'declined';
  if (t.status === 'closed') {
    return t.stored_receipt_id ? 'approved' : 'declined';
  }
  return 'pending';
}

export default React.memo(function TicketPortalModal({
  visible,
  onClose,
  isLight = true,
  isAdmin = false,
  isManager = false,
  currentUser = null,
  tickets = [],
  isLoading = false,
  onRefresh,
  onCreateTicket,
  onApproveTicket,
  onRejectTicket,
  onCloseTicket,
  onAcknowledgeTicket,
  onOpenExpenseScanner,
  palette = null
}) {
  const p = palette || DEFAULT_BRAND.palette;
  const { width } = useWindowDimensions();
  const isPhone = width < 600;
  const [activeTab, setActiveTab] = useState(isManager && !isAdmin ? 'new' : 'list');
  const [outcomeTab, setOutcomeTab] = useState('pending');
  const [typeFilter, setTypeFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Manager new ticket form state
  const defaultEstablishment = currentUser?.assignedBranch || currentUser?.branch || currentUser?.department || '';
  const [ticketType, setTicketType] = useState('sales');
  const [title, setTitle] = useState('');
  const [establishment, setEstablishment] = useState(defaultEstablishment);
  const [receiptDate, setReceiptDate] = useState(() => localTodayYMD());
  const [amount, setAmount] = useState('');
  const [managerNotes, setManagerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Keep default ticket date & establishment synced whenever modal opens
  useEffect(() => {
    if (visible) {
      setReceiptDate(localTodayYMD());
      setEstablishment(defaultEstablishment);
    }
  }, [visible, defaultEstablishment]);

  // Admin per-ticket review notes & receipt preview modal
  const [adminNotesMap, setAdminNotesMap] = useState({});
  const [busyTicketId, setBusyTicketId] = useState(null);
  const [previewTicket, setPreviewTicket] = useState(null);

  useEffect(() => {
    setActiveTab(isManager && !isAdmin ? 'new' : 'list');
    setOutcomeTab('pending');
    setTypeFilter('all');
    setBranchFilter('all');
    setDateFilter('');
    setSearchQuery('');
    setAdminNotesMap({});
  }, [currentUser?.id, isManager, isAdmin]);

  const availableDates = useMemo(() => {
    const set = new Set();
    for (const t of tickets) {
      const d = String(t?.payload?.receipt_date || '').trim();
      if (d) set.add(d);
    }
    return [...set].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  }, [tickets]);

  const formatDateOption = (ymd) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
    if (!m) return ymd;
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const ticketDatesSet = useMemo(() => new Set(availableDates), [availableDates]);
  const unreadConfirmations = useMemo(
    () => tickets.filter(t => t.status === 'closed' && t.confirmation_message && !t.confirmation_read_at),
    [tickets]
  );

  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter(t => {
      if (typeFilter !== 'all' && String(t.ticket_type || '').toLowerCase() !== typeFilter) return false;
      if (isAdmin && branchFilter !== 'all' && t.branch !== branchFilter) return false;
      if (dateFilter && String(t.payload?.receipt_date || '') !== dateFilter) return false;
      if (q) {
        const payload = t.payload || {};
        const haystack = [
          t.ticket_number,
          t.title,
          t.branch,
          t.ticket_type,
          t.creator_name,
          t.manager_notes,
          t.admin_notes,
          payload.establishment,
          payload.receipt_date,
          payload.description,
          String(payload.amount ?? '')
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, typeFilter, branchFilter, dateFilter, searchQuery, isAdmin]);

  const outcomeCounts = useMemo(() => {
    const counts = { pending: 0, approved: 0, declined: 0 };
    for (const t of baseFiltered) {
      counts[getTicketOutcome(t)] += 1;
    }
    return counts;
  }, [baseFiltered]);

  const visibleTickets = useMemo(
    () => baseFiltered.filter(t => getTicketOutcome(t) === outcomeTab),
    [baseFiltered, outcomeTab]
  );

  const handleCreate = async () => {
    const numAmt = parseFloat(amount);
    if (!title.trim() || !receiptDate.trim() || Number.isNaN(numAmt) || numAmt < 0) {
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onCreateTicket({
        ticket_type: ticketType,
        title: title.trim(),
        establishment: establishment.trim() || defaultEstablishment,
        receipt_date: receiptDate.trim(),
        amount: numAmt,
        description: '',
        manager_notes: managerNotes.trim()
      });
      if (ok) {
        setTitle('');
        setEstablishment(defaultEstablishment);
        setAmount('');
        setManagerNotes('');
        setOutcomeTab('pending');
        setActiveTab('list');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const [confirmDeclineId, setConfirmDeclineId] = useState(null);

  const runTicketAction = async (ticketId, fn) => {
    setBusyTicketId(ticketId);
    try {
      await fn();
    } finally {
      setBusyTicketId(null);
      setConfirmDeclineId(null);
    }
  };

  const bgCard = isLight ? '#ffffff' : '#1e293b';
  const bgTrack = isLight ? '#f4f2ee' : '#0f172a';
  const borderCol = isLight ? '#e5e2dc' : '#334155';
  const dividerCol = isLight ? '#efede8' : '#293548';
  const inputBorder = isLight ? '#d6d2c9' : '#475569';
  const textMain = isLight ? '#1c1917' : '#f8fafc';
  const textMuted = isLight ? '#6b655e' : '#94a3b8';

  const inputStyle = {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: inputBorder,
    backgroundColor: bgCard,
    color: textMain,
    fontSize: 13
  };

  const selectStyle = {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: inputBorder,
    backgroundColor: bgCard,
    color: textMain,
    fontSize: 13,
    fontWeight: '500',
    cursor: 'pointer'
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: isPhone ? 10 : 16
      }}>
        <View style={{
          width: '100%',
          maxWidth: 700,
          maxHeight: isPhone ? '92%' : '88%',
          backgroundColor: bgCard,
          borderRadius: RADIUS.lg || 14,
          borderWidth: 1,
          borderColor: borderCol,
          overflow: 'hidden'
        }}>
          {/* Header */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: isPhone ? 16 : 20,
            paddingVertical: isPhone ? 14 : 16,
            borderBottomWidth: 1,
            borderBottomColor: dividerCol
          }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: textMain, letterSpacing: -0.2 }}>
                {isAdmin ? 'Ticket Approvals' : 'Tickets'}
              </Text>
              <Text style={{ fontSize: 12.5, color: textMuted }}>
                {isAdmin
                  ? 'Review manager submissions before saving to branch records.'
                  : `${currentUser?.assignedBranch || currentUser?.branch || 'Branch'} · Submissions are saved after Admin approval.`}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close tickets"
              style={{ padding: 6, borderRadius: 6 }}
            >
              <X size={18} color={textMuted} />
            </TouchableOpacity>
          </View>

          {/* Manager Top Switcher */}
          {isManager && !isAdmin && (
            <View style={{
              flexDirection: 'row',
              gap: 16,
              paddingHorizontal: isPhone ? 16 : 20,
              borderBottomWidth: 1,
              borderBottomColor: dividerCol
            }}>
              {[
                { key: 'new', label: 'New Ticket' },
                {
                  key: 'list',
                  label: unreadConfirmations.length > 0
                    ? `My Tickets (${tickets.length}) · ${unreadConfirmations.length} new`
                    : `My Tickets (${tickets.length})`
                }
              ].map(t => {
                const active = activeTab === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => {
                      setActiveTab(t.key);
                      if (t.key === 'list' && onRefresh) onRefresh();
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={{
                      paddingVertical: 11,
                      borderBottomWidth: 2,
                      borderBottomColor: active ? p.primary : 'transparent'
                    }}
                  >
                    <Text style={{
                      fontSize: 13,
                      fontWeight: active ? '700' : '500',
                      color: active ? textMain : textMuted
                    }}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Body */}
          <ScrollView style={{ padding: isPhone ? 14 : 20 }} contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
            {/* Manager Confirmation Notice */}
            {isManager && !isAdmin && unreadConfirmations.length > 0 && (
              <View style={{
                borderRadius: 10,
                borderWidth: 1,
                borderColor: 'rgba(22, 163, 74, 0.28)',
                backgroundColor: isLight ? 'rgba(22, 163, 74, 0.06)' : 'rgba(22, 163, 74, 0.14)',
                overflow: 'hidden'
              }}>
                {unreadConfirmations.map((t, idx) => (
                  <View
                    key={`conf-${t.id}`}
                    style={{
                      flexDirection: isPhone ? 'column' : 'row',
                      alignItems: isPhone ? 'stretch' : 'center',
                      justifyContent: 'space-between',
                      gap: isPhone ? 8 : 12,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderTopWidth: idx > 0 ? 1 : 0,
                      borderTopColor: 'rgba(22, 163, 74, 0.16)'
                    }}
                  >
                    <Text style={{ flex: isPhone ? undefined : 1, fontSize: 12.5, color: textMain, lineHeight: 18 }}>
                      {formatConfirmationMessage(t.confirmation_message)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => runTicketAction(t.id, () => onAcknowledgeTicket(t.id))}
                      disabled={busyTicketId === t.id}
                      accessibilityRole="button"
                      style={{
                        alignSelf: isPhone ? 'flex-start' : undefined,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: 'rgba(22, 163, 74, 0.35)',
                        backgroundColor: bgCard
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#15803d' }}>
                        Dismiss
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {/* Manager New Ticket Form */}
            {isManager && !isAdmin && activeTab === 'new' ? (
              <View style={{ gap: 14 }}>
                <View style={{ gap: 5 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, letterSpacing: 0.4 }}>
                    ESTABLISHMENT / PAYEE
                  </Text>
                  <TextInput
                    value={establishment}
                    onChangeText={setEstablishment}
                    placeholder={defaultEstablishment || 'Establishment'}
                    placeholderTextColor={textMuted}
                    style={inputStyle}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, letterSpacing: 0.4 }}>
                    CATEGORY
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {CREATE_TICKET_TYPES.map(tt => {
                      const active = ticketType === tt.key;
                      return (
                        <TouchableOpacity
                          key={tt.key}
                          onPress={() => {
                            if (tt.key === 'expenses' && onOpenExpenseScanner) {
                              onOpenExpenseScanner();
                              return;
                            }
                            setTicketType(tt.key);
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          style={{
                            minWidth: 96,
                            flexGrow: 1,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            borderRadius: 8,
                            alignItems: 'center',
                            borderWidth: 1,
                            borderColor: active ? p.primary : inputBorder,
                            backgroundColor: active ? (isLight ? p.soft : `rgba(${p.rgb}, 0.16)`) : bgCard
                          }}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: active ? '700' : '500', color: active ? p.primary : textMain }}>
                            {tt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={{ flexDirection: isPhone ? 'column' : 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, letterSpacing: 0.4 }}>TITLE</Text>
                    <TextInput
                      value={title}
                      onChangeText={setTitle}
                      placeholder={`Daily ${ticketType} summary`}
                      placeholderTextColor={textMuted}
                      style={inputStyle}
                    />
                  </View>
                  <View style={{ width: isPhone ? '100%' : 165, gap: 5 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, letterSpacing: 0.4 }}>DATE</Text>
                    {Platform.OS === 'web' ? (
                      <input
                        type="date"
                        value={receiptDate}
                        onChange={e => setReceiptDate(e.target.value)}
                        aria-label="Ticket date"
                        style={{
                          ...inputStyle,
                          width: '100%',
                          boxSizing: 'border-box',
                          fontFamily: 'inherit',
                          fontVariantNumeric: 'tabular-nums',
                          colorScheme: isLight ? 'light' : 'dark',
                          cursor: 'pointer'
                        }}
                      />
                    ) : (
                      <TextInput
                        value={receiptDate}
                        onChangeText={setReceiptDate}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor={textMuted}
                        style={[inputStyle, { fontVariant: ['tabular-nums'] }]}
                      />
                    )}
                  </View>
                </View>

                <View style={{ gap: 5 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, letterSpacing: 0.4 }}>AMOUNT (₱)</Text>
                  <TextInput
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor={textMuted}
                    style={[inputStyle, { fontVariant: ['tabular-nums'] }]}
                  />
                </View>

                <View style={{ gap: 5 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted, letterSpacing: 0.4 }}>
                    NOTE FOR ADMIN (OPTIONAL)
                  </Text>
                  <TextInput
                    value={managerNotes}
                    onChangeText={setManagerNotes}
                    placeholder="OR# or verification remarks"
                    placeholderTextColor={textMuted}
                    style={inputStyle}
                  />
                </View>

                <TouchableOpacity
                  onPress={handleCreate}
                  disabled={submitting || !title.trim() || !amount.trim()}
                  accessibilityRole="button"
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 11,
                    borderRadius: 8,
                    backgroundColor: (!title.trim() || !amount.trim() || submitting) ? '#9ca3af' : p.primary
                  }}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#ffffff' }}>
                    {submitting ? 'Submitting...' : 'Submit Ticket'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Ticket List */
              <View style={{ gap: 12 }}>
                {/* Segmented Status Tabs */}
                <View style={{
                  flexDirection: 'row',
                  gap: 4,
                  padding: 3,
                  borderRadius: 9,
                  backgroundColor: bgTrack,
                  borderWidth: 1,
                  borderColor: dividerCol
                }}>
                  {OUTCOME_TABS.map(tab => {
                    const active = outcomeTab === tab.key;
                    const count = outcomeCounts[tab.key];
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        onPress={() => setOutcomeTab(tab.key)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        style={{
                          flex: 1,
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingVertical: 7,
                          borderRadius: 7,
                          backgroundColor: active ? bgCard : 'transparent',
                          borderWidth: active ? 1 : 0,
                          borderColor: active ? borderCol : 'transparent'
                        }}
                      >
                        <Text style={{
                          fontSize: 12.5,
                          fontWeight: active ? '700' : '500',
                          fontVariant: ['tabular-nums'],
                          color: active ? textMain : textMuted
                        }}>
                          {`${tab.label} (${count})`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Search + Filter Bar */}
                <View style={{ flexDirection: isPhone ? 'column' : 'row', gap: 8, alignItems: isPhone ? 'stretch' : 'center', position: 'relative', zIndex: 40 }}>
                  <View style={{
                    flex: isPhone ? undefined : 1,
                    width: isPhone ? '100%' : undefined,
                    height: 38,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: inputBorder,
                    backgroundColor: bgCard
                  }}>
                    <Search size={14} color={textMuted} />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="Search tickets..."
                      placeholderTextColor={textMuted}
                      style={{ flex: 1, fontSize: 13, color: textMain }}
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Clear search">
                        <X size={13} color={textMuted} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {Platform.OS === 'web' && (
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <select
                        value={typeFilter}
                        onChange={e => setTypeFilter(e.target.value)}
                        style={{ ...selectStyle, flex: isPhone ? '1 1 46%' : undefined, minWidth: 0 }}
                        aria-label="Filter by category"
                      >
                        <option value="all">All Categories</option>
                        {TICKET_TYPES.map(tt => (
                          <option key={tt.key} value={tt.key}>{tt.label}</option>
                        ))}
                      </select>

                      {isAdmin && (
                        <select
                          value={branchFilter}
                          onChange={e => setBranchFilter(e.target.value)}
                          style={{ ...selectStyle, flex: isPhone ? '1 1 46%' : undefined, minWidth: 0 }}
                          aria-label="Filter by branch"
                        >
                          <option value="all">All Branches</option>
                          <option value="PETC">PETC</option>
                          <option value="Knoah Mari">Knoah Mari</option>
                          <option value="Red Goose">Red Goose</option>
                          <option value="STC">STC</option>
                        </select>
                      )}

                      <DateCalendarDropdown
                        value={dateFilter}
                        onChange={setDateFilter}
                        ticketDatesSet={ticketDatesSet}
                        selectStyle={selectStyle}
                        isLight={isLight}
                        isPhone={isPhone}
                        bgCard={bgCard}
                        borderCol={borderCol}
                        textMain={textMain}
                        textMuted={textMuted}
                        accentColor={p.primary}
                        labelFormatter={formatDateOption}
                      />
                    </View>
                  )}
                </View>

                {/* Ticket Table / List */}
                {isLoading ? (
                  <Text style={{ fontSize: 13, color: textMuted, textAlign: 'center', paddingVertical: 24 }}>
                    Loading tickets...
                  </Text>
                ) : visibleTickets.length === 0 ? (
                  <View style={{
                    padding: 28,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: borderCol,
                    alignItems: 'center'
                  }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: textMain }}>
                      {`No ${outcomeTab} tickets`}
                    </Text>
                    <Text style={{ fontSize: 12, color: textMuted, marginTop: 4 }}>
                      {searchQuery || typeFilter !== 'all' || branchFilter !== 'all'
                        ? 'Try clearing your search or filters.'
                        : 'Tickets in this view will appear here.'}
                    </Text>
                  </View>
                ) : (
                  <View style={{
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: borderCol,
                    backgroundColor: bgCard,
                    overflow: 'hidden'
                  }}>
                    {visibleTickets.map((t, idx) => {
                      const payload = t.payload || {};
                      const amtNum = Number(payload.amount || 0);
                      const isBusy = busyTicketId === t.id;
                      const typeLabel = TICKET_TYPES.find(tt => tt.key === t.ticket_type)?.label || t.ticket_type;

                      return (
                        <View
                          key={t.id}
                          style={{
                            paddingHorizontal: 14,
                            paddingVertical: 12,
                            borderTopWidth: idx > 0 ? 1 : 0,
                            borderTopColor: dividerCol,
                            gap: 4
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                            <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '600', color: textMain }} numberOfLines={2}>
                              {t.title}
                            </Text>
                            <Text style={{
                              fontSize: 14,
                              fontWeight: '700',
                              fontVariant: ['tabular-nums'],
                              color: textMain
                            }}>
                              {`₱${amtNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                            <Text style={{ fontSize: 12, color: textMuted, flex: 1, minWidth: 160 }}>
                              {`${typeLabel} · ${t.branch} · ${payload.receipt_date || '—'}${t.creator?.name ? ` · by ${t.creator.name}` : ''}`}
                            </Text>
                            <TouchableOpacity
                              onPress={() => setPreviewTicket(t)}
                              accessibilityRole="button"
                              accessibilityLabel={`View receipt details for ${t.title}`}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 6,
                                borderWidth: 1,
                                borderColor: borderCol,
                                backgroundColor: bgTrack,
                              }}
                            >
                              <Eye size={13} color={p.primary} />
                              <Text style={{ fontSize: 11.5, fontWeight: '700', color: textMain }}>
                                {(payload.file_path || payload.preview_data?.image) ? 'View Receipt' : 'View Details'}
                              </Text>
                            </TouchableOpacity>
                          </View>

                          {!!payload.description && (
                            <Text style={{ fontSize: 12.5, color: textMain, marginTop: 2 }}>
                              {payload.description}
                            </Text>
                          )}

                          {!!t.admin_notes && (
                            <Text style={{ fontSize: 12, color: textMuted, marginTop: 2 }}>
                              {`Note: ${t.admin_notes}`}
                            </Text>
                          )}

                          {/* Admin Review Actions */}
                          {isAdmin && t.status === 'pending' && (
                            <View style={{ gap: 8, marginTop: 8 }}>
                              <TextInput
                                value={adminNotesMap[t.id] || ''}
                                onChangeText={val => setAdminNotesMap(prev => ({ ...prev, [t.id]: val }))}
                                placeholder="Optional note or reason..."
                                placeholderTextColor={textMuted}
                                style={[inputStyle, { height: 34, fontSize: 12 }]}
                              />
                              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                <TouchableOpacity
                                  disabled={isBusy}
                                  onPress={() => runTicketAction(t.id, () => onApproveTicket(t.id, adminNotesMap[t.id] || '', true))}
                                  accessibilityRole="button"
                                  style={{
                                    flex: isPhone ? 1 : undefined,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 6,
                                    paddingHorizontal: 14,
                                    paddingVertical: isPhone ? 10 : 7,
                                    borderRadius: 7,
                                    backgroundColor: '#16a34a',
                                    opacity: isBusy ? 0.6 : 1,
                                  }}
                                >
                                  {isBusy ? <ActivityIndicator size="small" color="#ffffff" /> : null}
                                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#ffffff' }}>
                                    {isBusy ? 'Processing...' : 'Approve & Save'}
                                  </Text>
                                </TouchableOpacity>
                                {confirmDeclineId === t.id ? (
                                  <>
                                    <TouchableOpacity
                                      disabled={isBusy}
                                      onPress={() => runTicketAction(t.id, () => onRejectTicket(t.id, adminNotesMap[t.id] || '', true))}
                                      accessibilityRole="button"
                                      style={{
                                        flex: isPhone ? 1 : undefined,
                                        alignItems: 'center',
                                        paddingHorizontal: 14,
                                        paddingVertical: isPhone ? 10 : 7,
                                        borderRadius: 7,
                                        backgroundColor: '#dc2626',
                                        opacity: isBusy ? 0.6 : 1,
                                      }}
                                    >
                                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>
                                        Confirm Decline
                                      </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      disabled={isBusy}
                                      onPress={() => setConfirmDeclineId(null)}
                                      accessibilityRole="button"
                                      style={{
                                        alignItems: 'center',
                                        paddingHorizontal: 10,
                                        paddingVertical: isPhone ? 10 : 7,
                                        borderRadius: 7,
                                        borderWidth: 1,
                                        borderColor: borderCol,
                                        backgroundColor: bgCard,
                                      }}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '600', color: textMuted }}>
                                        Cancel
                                      </Text>
                                    </TouchableOpacity>
                                  </>
                                ) : (
                                  <TouchableOpacity
                                    disabled={isBusy}
                                    onPress={() => setConfirmDeclineId(t.id)}
                                    accessibilityRole="button"
                                    style={{
                                      flex: isPhone ? 1 : undefined,
                                      alignItems: 'center',
                                      paddingHorizontal: 14,
                                      paddingVertical: isPhone ? 10 : 7,
                                      borderRadius: 7,
                                      borderWidth: 1,
                                      borderColor: 'rgba(220, 38, 38, 0.35)',
                                      backgroundColor: bgCard,
                                      opacity: isBusy ? 0.6 : 1,
                                    }}
                                  >
                                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#dc2626' }}>
                                      Decline
                                    </Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>
                          )}

                          {isAdmin && (t.status === 'approved' || t.status === 'rejected') && (
                            <TouchableOpacity
                              disabled={isBusy}
                              onPress={() => runTicketAction(t.id, () => onCloseTicket(t.id, ''))}
                              accessibilityRole="button"
                              style={{
                                alignSelf: 'flex-start',
                                marginTop: 6,
                                paddingHorizontal: 12,
                                paddingVertical: 6,
                                borderRadius: 7,
                                backgroundColor: '#1c1917'
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '600', color: '#ffffff' }}>
                                Close Ticket
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      <TicketReceiptPreviewModal
        ticket={previewTicket}
        onClose={() => setPreviewTicket(null)}
        isLight={isLight}
        isPhone={isPhone}
        isAdmin={isAdmin}
        p={p}
        bgCard={bgCard}
        bgSubtle={bgTrack}
        borderCol={borderCol}
        textMain={textMain}
        textMuted={textMuted}
        inputStyle={inputStyle}
        adminNote={previewTicket ? (adminNotesMap[previewTicket.id] || '') : ''}
        onChangeAdminNote={(val) => {
          if (!previewTicket) return;
          setAdminNotesMap(prev => ({ ...prev, [previewTicket.id]: val }));
        }}
        isBusy={previewTicket ? busyTicketId === previewTicket.id : false}
        onApprove={async () => {
          if (!previewTicket) return;
          const id = previewTicket.id;
          const note = adminNotesMap[id] || '';
          const ok = await runTicketAction(id, () => onApproveTicket(id, note, true));
          if (ok !== false) setPreviewTicket(null);
        }}
        onReject={async () => {
          if (!previewTicket) return;
          const id = previewTicket.id;
          const note = adminNotesMap[id] || '';
          const ok = await runTicketAction(id, () => onRejectTicket(id, note, true));
          if (ok !== false) setPreviewTicket(null);
        }}
      />
    </Modal>
  );
});

function TicketReceiptPreviewModal({
  ticket,
  onClose,
  isLight,
  isPhone,
  isAdmin,
  p,
  bgCard,
  bgSubtle,
  borderCol,
  textMain,
  textMuted,
  inputStyle,
  adminNote,
  onChangeAdminNote,
  isBusy,
  onApprove,
  onReject,
}) {
  const [imageUri, setImageUri] = useState('');
  const [loadingImg, setLoadingImg] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);

  const payload = ticket?.payload || {};
  const preview = payload.preview_data || {};
  const rawImageSource = payload.file_path || preview.image || '';

  useEffect(() => {
    setRotation(0);
    setZoomed(false);
    setConfirmDecline(false);
    if (!ticket || !rawImageSource) {
      setImageUri('');
      setLoadingImg(false);
      return undefined;
    }

    const cached = getCachedReceiptImage(rawImageSource);
    if (cached.isReady && cached.uri) {
      setImageUri(cached.uri);
      setLoadingImg(false);
      return undefined;
    }

    let cancelled = false;
    setLoadingImg(true);
    setImageUri('');
    fetchReceiptImageWithCache(rawImageSource)
      .then((uri) => {
        if (!cancelled) setImageUri(uri || '');
      })
      .catch(() => {
        if (!cancelled) setImageUri('');
      })
      .finally(() => {
        if (!cancelled) setLoadingImg(false);
      });

    return () => { cancelled = true; };
  }, [ticket?.id, rawImageSource]);

  if (!ticket) return null;

  const lineItems = Array.isArray(preview.lineItems)
    ? preview.lineItems
    : Array.isArray(preview.line_items)
      ? preview.line_items
      : Array.isArray(preview.items)
        ? preview.items
        : [];

  const lineItemsSum = lineItems.reduce((sum, li) => {
    const val = Number(li?.amount ?? li?.total ?? li?.price ?? 0);
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  const ticketAmount = Number(payload.amount || 0);
  const hasSumMismatch = lineItems.length > 0 && Math.abs(lineItemsSum - ticketAmount) > 0.5;
  const orRef = preview.orSiNo || preview.or_si_no || preview.orNumber || preview.reference || payload.reference || '';
  const establishment = payload.establishment || preview.supplier || ticket.branch || '—';
  const typeLabel = TICKET_TYPES.find(tt => tt.key === ticket.ticket_type)?.label || ticket.ticket_type;

  const formatMoney = (v) =>
    `₱${(Number(v) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <Modal visible={Boolean(ticket)} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isPhone ? 10 : 20,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 1060,
            maxHeight: isPhone ? '95%' : '92%',
            backgroundColor: bgCard,
            borderRadius: RADIUS.lg,
            borderWidth: 1,
            borderColor: borderCol,
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingHorizontal: isPhone ? 14 : 20,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: borderCol,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: textMain }} numberOfLines={1}>
                {`Verify Ticket · ${ticket.title}`}
              </Text>
              <Text style={{ fontSize: 11.5, color: textMuted, marginTop: 2 }} numberOfLines={1}>
                {`${ticket.ticket_number || 'Ticket'} · ${typeLabel} · ${ticket.branch} · ${payload.receipt_date || '—'}`}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={{
                width: 30,
                height: 30,
                borderRadius: 999,
                backgroundColor: bgSubtle,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
              accessibilityRole="button"
              accessibilityLabel="Close receipt preview"
            >
              <X size={16} color={textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: isPhone ? 14 : 18, gap: 14 }}>
            <View style={{ flexDirection: isPhone ? 'column' : 'row', gap: 16, alignItems: 'stretch' }}>
              {/* Left: Scanned Receipt Image */}
              <View
                style={{
                  flex: isPhone ? undefined : 1.35,
                  minHeight: isPhone ? 360 : 520,
                  backgroundColor: isLight ? '#f8fafc' : '#0f172a',
                  borderRadius: RADIUS.md,
                  borderWidth: 1,
                  borderColor: borderCol,
                  overflow: 'hidden',
                  justifyContent: 'space-between',
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: borderCol,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: textMuted, letterSpacing: 0.4 }}>
                    ATTACHED RECEIPT
                  </Text>
                  {imageUri ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => setRotation(r => (r + 90) % 360)}
                        style={{ padding: 5, borderRadius: 6, backgroundColor: bgCard, borderWidth: 1, borderColor: borderCol }}
                        accessibilityRole="button"
                        accessibilityLabel="Rotate receipt 90 degrees"
                      >
                        <RotateCw size={13} color={textMain} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setZoomed(z => !z)}
                        style={{ padding: 5, borderRadius: 6, backgroundColor: bgCard, borderWidth: 1, borderColor: borderCol }}
                        accessibilityRole="button"
                        accessibilityLabel={zoomed ? 'Reset zoom' : 'Zoom receipt'}
                      >
                        {zoomed ? <ZoomOut size={13} color={textMain} /> : <ZoomIn size={13} color={textMain} />}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                <View style={{ flex: 1, minHeight: isPhone ? 320 : 480, alignItems: 'center', justifyContent: 'center', padding: 4, overflow: 'auto' }}>
                  {loadingImg ? (
                    <View style={{ alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator size="small" color={p.primary} />
                      <Text style={{ fontSize: 12, color: textMuted }}>Loading receipt image...</Text>
                    </View>
                  ) : imageUri ? (
                    <img
                      src={imageUri}
                      alt={`Receipt for ${ticket.title}`}
                      onClick={() => setZoomed(z => !z)}
                      title={zoomed ? 'Click to fit' : 'Click to zoom'}
                      style={{
                        width: zoomed ? '180%' : '100%',
                        maxWidth: zoomed ? 'none' : '100%',
                        maxHeight: zoomed ? 'none' : (isPhone ? 440 : 580),
                        objectFit: 'contain',
                        borderRadius: 6,
                        cursor: zoomed ? 'zoom-out' : 'zoom-in',
                        transform: `rotate(${rotation}deg)`,
                        transition: 'transform 150ms ease',
                      }}
                    />
                  ) : (
                    <View style={{ alignItems: 'center', gap: 6, padding: 20 }}>
                      <FileText size={26} color={textMuted} />
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: textMuted, textAlign: 'center' }}>
                        No receipt image attached to this ticket.
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Right: Extracted Receipt Data & Line Items */}
              <View style={{ flex: 1, gap: 10 }}>
                <View
                  style={{
                    padding: 12,
                    borderRadius: RADIUS.md,
                    borderWidth: 1,
                    borderColor: borderCol,
                    backgroundColor: bgSubtle,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: textMuted }}>DECLARED TOTAL</Text>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: textMain, fontVariant: ['tabular-nums'] }}>
                      {formatMoney(ticketAmount)}
                    </Text>
                  </View>

                  <View style={{ height: 1, backgroundColor: borderCol }} />

                  {[
                    { label: 'Establishment / Store', value: establishment },
                    { label: 'Branch', value: ticket.branch },
                    { label: 'Receipt Date', value: payload.receipt_date || '—' },
                    { label: 'OR / SI / Ref #', value: orRef || '—' },
                    { label: 'Submitted By', value: ticket.creator?.name ? `${ticket.creator.name}${ticket.creator.position ? ` (${ticket.creator.position})` : ''}` : '—' },
                    { label: 'File Name', value: payload.file_name || '—' },
                  ].map((row) => (
                    <View key={row.label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                      <Text style={{ fontSize: 11.5, color: textMuted }}>{row.label}</Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: textMain, flexShrink: 1, textAlign: 'right' }} numberOfLines={2}>
                        {row.value}
                      </Text>
                    </View>
                  ))}

                  {!!(payload.description || ticket.manager_notes) && (
                    <View style={{ marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: borderCol, gap: 2 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: textMuted }}>NOTES / PARTICULARS</Text>
                      <Text style={{ fontSize: 12, color: textMain }}>
                        {payload.description || ticket.manager_notes}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Itemized Line Items */}
                <View
                  style={{
                    padding: 12,
                    borderRadius: RADIUS.md,
                    borderWidth: 1,
                    borderColor: hasSumMismatch ? '#f59e0b' : borderCol,
                    backgroundColor: bgCard,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: textMuted }}>
                      {`ITEMIZED LINES (${lineItems.length})`}
                    </Text>
                    {lineItems.length > 0 && (
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: hasSumMismatch ? '#d97706' : '#059669', fontVariant: ['tabular-nums'] }}>
                        {`Sum: ${formatMoney(lineItemsSum)}`}
                      </Text>
                    )}
                  </View>

                  {hasSumMismatch && (
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#d97706' }}>
                      Line items sum differs from the declared ticket total. Check the receipt image before approving.
                    </Text>
                  )}

                  {lineItems.length === 0 ? (
                    <Text style={{ fontSize: 11.5, color: textMuted }}>
                      No itemized line items extracted. Verify total against the attached receipt image.
                    </Text>
                  ) : (
                    <View style={{ gap: 5, maxHeight: 170, overflow: 'auto' }}>
                      {lineItems.map((li, idx) => {
                        const itemName = String(li?.name || li?.item || li?.description || `Item ${idx + 1}`).trim();
                        const qty = Number(li?.qty ?? li?.quantity ?? 1);
                        const amt = Number(li?.amount ?? li?.total ?? li?.price ?? 0);
                        return (
                          <View
                            key={`${itemName}-${idx}`}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              paddingVertical: 4,
                              borderTopWidth: idx > 0 ? 1 : 0,
                              borderTopColor: borderCol,
                            }}
                          >
                            <Text style={{ flex: 1, fontSize: 12, color: textMain }} numberOfLines={1}>
                              {`${Number.isFinite(qty) && qty > 1 ? `${qty}× ` : ''}${itemName}`}
                            </Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: textMain, fontVariant: ['tabular-nums'] }}>
                              {formatMoney(amt)}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Footer: Quick Verify & Approve/Decline */}
          {isAdmin && ticket.status === 'pending' && (
            <View
              style={{
                paddingHorizontal: isPhone ? 14 : 18,
                paddingVertical: 12,
                borderTopWidth: 1,
                borderTopColor: borderCol,
                backgroundColor: bgSubtle,
                gap: 8,
              }}
            >
              <TextInput
                value={adminNote}
                onChangeText={onChangeAdminNote}
                placeholder="Optional admin note or decline reason..."
                placeholderTextColor={textMuted}
                style={[inputStyle, { height: 34, fontSize: 12 }]}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                {confirmDecline ? (
                  <>
                    <TouchableOpacity
                      disabled={isBusy}
                      onPress={onReject}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 7,
                        backgroundColor: '#dc2626',
                        opacity: isBusy ? 0.6 : 1,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>
                        Confirm Decline
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={isBusy}
                      onPress={() => setConfirmDecline(false)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 7,
                        borderWidth: 1,
                        borderColor: borderCol,
                        backgroundColor: bgCard,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: textMain }}>
                        Cancel
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    disabled={isBusy}
                    onPress={() => setConfirmDecline(true)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 7,
                      borderWidth: 1,
                      borderColor: 'rgba(220, 38, 38, 0.35)',
                      backgroundColor: bgCard,
                      opacity: isBusy ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#dc2626' }}>
                      Decline
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  disabled={isBusy}
                  onPress={onApprove}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 7,
                    backgroundColor: '#16a34a',
                    opacity: isBusy ? 0.6 : 1,
                  }}
                >
                  {isBusy ? <ActivityIndicator size="small" color="#ffffff" /> : null}
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>
                    {isBusy ? 'Saving...' : 'Approve & Save to Database'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
