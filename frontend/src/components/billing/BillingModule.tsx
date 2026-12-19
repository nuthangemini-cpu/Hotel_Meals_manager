import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ban,
  BedDouble,
  CheckCircle2,
  CreditCard,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { calculateBillTotals } from '../../lib/financeEngine';
import { formatDateTime, formatINR } from '../../lib/formatters';
import { billCancelSchema, billRefundSchema } from '../../lib/schemas';
import type {
  ActiveOrderItem,
  Bill,
  MealPeriod,
  MenuItem,
  PaymentMethod,
  ServiceType,
} from '../../types/domain';
import CountUp from '../reactbits/CountUp';
import { GlareHover } from '../reactbits/GlareHover';
import { FilterDropdown, SearchBar, StatusBadge } from '../common/CommonWidgets';
import { DataTable, type TableColumn } from '../tables/DataTable';
import {
  Button,
  FieldError,
  FormDialog,
  Input,
  Label,
  SegmentedTabs,
  Select,
  Textarea,
  cn,
} from '../ui/Primitives';

function inferMealPeriod(): MealPeriod {
  const hr = new Date().getHours();
  if (hr < 11) return 'Breakfast';
  if (hr < 16) return 'Lunch';
  return 'Dinner';
}

export function BillingModule() {
  const {
    db,
    upsertActiveOrder,
    settleBill,
    cancelBill,
    refundBill,
    notify,
  } = useHotel();

  const [tab, setTab] = useState<'pos' | 'history'>('pos');

  // POS State
  const [serviceType, setServiceType] = useState<ServiceType>('table');
  const firstTable = db.locations.find((l) => l.service_type === 'table')!;
  const [selectedLocationId, setSelectedLocationId] = useState<string>(firstTable.id);
  const [guestName, setGuestName] = useState<string>('Walk-in Guest');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>(inferMealPeriod());
  const [cartItems, setCartItems] = useState<ActiveOrderItem[]>(() => {
    const parked = db.active_orders.find((o) => o.location_id === firstTable.id);
    return parked ? parked.items : [];
  });
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dietaryFilter, setDietaryFilter] = useState<string>('all');
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [locationGridOpen, setLocationGridOpen] = useState<boolean>(false);

  // Modals
  const [receiptBill, setReceiptBill] = useState<Bill | null>(null);
  const [upiModalOpen, setUpiModalOpen] = useState<boolean>(false);
  const [cancelTarget, setCancelTarget] = useState<Bill | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelError, setCancelError] = useState<string | undefined>();
  const [refundTarget, setRefundTarget] = useState<Bill | null>(null);
  const [refundAmount, setRefundAmount] = useState<string>('');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('UPI');
  const [refundReason, setRefundReason] = useState<string>('');
  const [refundError, setRefundError] = useState<string | undefined>();

  // History filters
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>('all');
  const [historyServiceFilter, setHistoryServiceFilter] = useState<string>('all');

  const locationsOfMode = useMemo(
    () => db.locations.filter((l) => l.service_type === serviceType),
    [db.locations, serviceType]
  );

  const selectedLocation =
    db.locations.find((l) => l.id === selectedLocationId) || locationsOfMode[0];

  const selectLocation = (locationId: string) => {
    const loc = db.locations.find((l) => l.id === locationId);
    if (!loc) return;
    setSelectedLocationId(loc.id);
    setServiceType(loc.service_type);
    const parked = db.active_orders.find((o) => o.location_id === loc.id);
    if (parked) {
      setCartItems(parked.items);
      setGuestName(parked.guest_name);
      setGuestCount(parked.guest_count);
      setMealPeriod(parked.meal_period);
      setDiscountType(parked.discount_type);
      setDiscountValue(parked.discount_value);
    } else {
      setCartItems([]);
      setGuestName(loc.service_type === 'room_service' ? loc.guest_name || 'In-House Guest' : 'Walk-in Guest');
      setGuestCount(2);
      setDiscountType('percent');
      setDiscountValue(0);
    }
    setLocationGridOpen(false);
  };

  const switchServiceMode = (mode: ServiceType) => {
    setServiceType(mode);
    const first = db.locations.find((l) => l.service_type === mode);
    if (first) selectLocation(first.id);
  };

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return db.menu_items.filter((item) => {
      if (!item.is_available) return false;
      if (categoryFilter !== 'all' && item.category_id !== categoryFilter) return false;
      if (dietaryFilter !== 'all' && item.dietary_type !== dietaryFilter) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.menu_items, categoryFilter, dietaryFilter, menuSearch]);

  const addItemToCart = (item: MenuItem) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.menu_item_id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.menu_item_id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          menu_item_id: item.id,
          name: item.name,
          unit_price: item.price,
          quantity: 1,
        },
      ];
    });
  };

  const updateItemQty = (menuItemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((i) =>
          i.menu_item_id === menuItemId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeCartItem = (menuItemId: string) => {
    setCartItems((prev) => prev.filter((i) => i.menu_item_id !== menuItemId));
  };

  const billCalc = useMemo(
    () =>
      calculateBillTotals(
        cartItems,
        discountType,
        Number.isFinite(discountValue) ? discountValue : 0,
        db.settings.gst_rate_pct
      ),
    [cartItems, discountType, discountValue, db.settings.gst_rate_pct]
  );

  const handleParkOrder = () => {
    if (!selectedLocation) return;
    upsertActiveOrder({
      location_id: selectedLocation.id,
      location_code: selectedLocation.code,
      service_type: selectedLocation.service_type,
      guest_name: guestName,
      guest_count: guestCount,
      meal_period: mealPeriod,
      items: cartItems,
      discount_type: discountType,
      discount_value: discountValue,
    });
  };

  const handleSettleAndPrint = async () => {
    if (!selectedLocation || cartItems.length === 0) {
      notify({
        type: 'warning',
        title: 'Add items to order',
        description: 'Select at least one dish before generating a bill.',
      });
      return;
    }
    try {
      const created = await settleBill({
        location_id: selectedLocation.id,
        service_type: selectedLocation.service_type,
        location_code: selectedLocation.code,
        guest_name: guestName,
        guest_count: guestCount,
        meal_period: mealPeriod,
        items: cartItems,
        discount_type: discountType,
        discount_value: discountValue,
        payment_method: paymentMethod,
      });
      setCartItems([]);
      setDiscountValue(0);
      setReceiptBill(created);
    } catch {
      // Error toast is displayed by HotelContext
    }
  };

  const filteredBills = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return db.bills.filter((b) => {
      if (historyStatusFilter !== 'all' && b.status !== historyStatusFilter) return false;
      if (historyServiceFilter !== 'all' && b.service_type !== historyServiceFilter) return false;
      if (
        q &&
        !b.bill_number.toLowerCase().includes(q) &&
        !b.location_code.toLowerCase().includes(q) &&
        !b.guest_name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.bills, historySearch, historyStatusFilter, historyServiceFilter]);

  const billColumns: TableColumn<Bill>[] = [
    {
      key: 'bill_number',
      header: 'Bill #',
      sortValue: (b) => b.created_at,
      render: (b) => (
        <div>
          <p className="font-mono text-[13px] font-semibold text-[#172B3A]">{b.bill_number}</p>
          <p className="text-[11px] font-normal text-[#7B8790] font-mono">{formatDateTime(b.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Table / Room',
      sortValue: (b) => b.location_code,
      render: (b) => (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[13px] font-semibold text-[#172B3A]">
              {b.location_code}
            </span>
            <span className="text-xs font-normal text-[#7B8790]">
              · {b.service_type === 'room_service' ? 'Room Service' : 'Dine-In'}
            </span>
          </div>
          <p className="text-xs font-normal text-[#7B8790] truncate max-w-[170px]">
            {b.guest_name} ({b.guest_count} guests)
          </p>
        </div>
      ),
    },
    {
      key: 'meal',
      header: 'Meal',
      sortValue: (b) => b.meal_period,
      render: (b) => <span className="text-[13px] font-normal text-[#263746]">{b.meal_period}</span>,
    },
    {
      key: 'payment',
      header: 'Method',
      sortValue: (b) => b.payment_method,
      render: (b) => <span className="text-[13px] font-medium text-[#263746]">{b.payment_method}</span>,
    },
    {
      key: 'total',
      header: 'Gross / Net',
      align: 'right',
      sortValue: (b) => b.net_amount,
      render: (b) => (
        <div className="text-right font-mono tabular-nums">
          <p className="text-[13.5px] font-bold text-[#172B3A]">{formatINR(b.net_amount)}</p>
          {b.refunded_amount > 0 && (
            <p className="text-[11px] font-medium text-[#E16D65]">
              -{formatINR(b.refunded_amount)} ref
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (b) => b.status,
      render: (b) => (
        <StatusBadge
          tone={
            b.status === 'completed'
              ? 'success'
              : b.status === 'cancelled'
              ? 'danger'
              : 'warning'
          }
          label={
            b.status === 'completed'
              ? 'Completed'
              : b.status === 'cancelled'
              ? 'Cancelled'
              : b.status === 'partially_refunded'
              ? 'Partial Refund'
              : 'Refunded'
          }
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (b) => (
        <div className="inline-flex items-center gap-1 justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              setReceiptBill(b);
            }}
          >
            <Printer className="w-3.5 h-3.5" />
            Receipt
          </Button>
          {b.status !== 'cancelled' && b.net_amount > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                setRefundTarget(b);
                setRefundAmount(String(b.net_amount));
                setRefundMethod(b.payment_method);
                setRefundReason('');
                setRefundError(undefined);
              }}
              title="Issue Refund"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#E9A23B]" />
            </Button>
          )}
          {b.status === 'completed' && b.refunded_amount === 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                setCancelTarget(b);
                setCancelReason('');
                setCancelError(undefined);
              }}
              title="Cancel Bill"
            >
              <Ban className="w-3.5 h-3.5 text-[#E16D65]" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    const parsed = billCancelSchema.safeParse({ reason: cancelReason });
    if (!parsed.success) {
      setCancelError(parsed.error.issues[0]?.message);
      return;
    }
    cancelBill(cancelTarget.id, parsed.data.reason);
    setCancelTarget(null);
  };

  const handleConfirmRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const parsed = billRefundSchema.safeParse({
      amount: refundAmount,
      reason: refundReason,
      refund_method: refundMethod,
    });
    if (!parsed.success) {
      setRefundError(parsed.error.issues[0]?.message);
      return;
    }
    if (parsed.data.amount > refundTarget.net_amount) {
      setRefundError(`Refund cannot exceed remaining bill balance (${formatINR(refundTarget.net_amount)}).`);
      return;
    }
    refundBill(refundTarget.id, parsed.data);
    setRefundTarget(null);
  };

  const upiString = `upi://pay?pa=${encodeURIComponent(db.settings.upi_id)}&pn=${encodeURIComponent(
    db.settings.hotel_name
  )}&am=${billCalc.totalAmount.toFixed(2)}&cu=INR`;

  return (
    <div className="space-y-5">
      {/* Top Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'pos', label: 'POS Counter', count: db.active_orders.length },
            { id: 'history', label: 'Bill History & Refunds', count: db.bills.length },
          ]}
        />
        {tab === 'pos' && db.active_orders.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#7B8790]">Open orders:</span>
            {db.active_orders.map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => selectLocation(ord.location_id)}
                className={cn(
                  'px-2.5 py-1 rounded-md border font-mono text-xs font-medium cursor-pointer transition-colors',
                  ord.location_id === selectedLocation?.id
                    ? 'bg-[#168C78] text-white border-[#168C78]'
                    : 'bg-[#DFF3ED]/70 text-[#172B3A] border-[#BBE5D7] hover:bg-[#DFF3ED]'
                )}
              >
                {ord.location_code} ({ord.items.length})
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Menu Browser */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {/* Search & Dietary Filters */}
            <div className="bg-white border border-[#DCE7E3] rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <SearchBar
                  value={menuSearch}
                  onChange={setMenuSearch}
                  placeholder="Search dishes, curries, beverages..."
                  className="flex-1"
                />
                <FilterDropdown
                  label="Dietary Filter"
                  value={dietaryFilter}
                  onChange={setDietaryFilter}
                  options={[
                    { value: 'all', label: 'All Dietary' },
                    { value: 'veg', label: 'Vegetarian' },
                    { value: 'non_veg', label: 'Non-Vegetarian' },
                    { value: 'beverage', label: 'Beverages' },
                  ]}
                />
              </div>

              {/* Category Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={cn(
                    'relative px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    categoryFilter === 'all'
                      ? 'text-white'
                      : 'bg-[#F5F7F6] text-[#263746] hover:bg-[#DCE7E3]/60'
                  )}
                >
                  {categoryFilter === 'all' && (
                    <motion.span
                      layoutId="pos-cat-active"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-lg bg-[#172B3A]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">
                    All Categories ({db.menu_items.filter((m) => m.is_available).length})
                  </span>
                </button>
                {db.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={cn(
                      'relative px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                      categoryFilter === cat.id
                        ? 'text-white'
                        : 'bg-[#F5F7F6] text-[#263746] hover:bg-[#DCE7E3]/60'
                    )}
                  >
                    {categoryFilter === cat.id && (
                      <motion.span
                        layoutId="pos-cat-active"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-[#172B3A]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{cat.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Menu Grid (MotionSites Food & Drink card craft + React Bits GlareHover) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredMenu.map((item) => {
                const inCart = cartItems.find((c) => c.menu_item_id === item.id);
                const dietColor =
                  item.dietary_type === 'veg'
                    ? 'border-[#21976F] text-[#21976F]'
                    : item.dietary_type === 'non_veg'
                    ? 'border-[#E16D65] text-[#E16D65]'
                    : 'border-[#168C78] text-[#168C78]';

                return (
                  <GlareHover
                    key={item.id}
                    glareColor="#168C78"
                    glareOpacity={0.12}
                    glareSize={220}
                    className={cn(
                      'group bg-white border rounded-xl transition-all duration-150 flex flex-col hover:border-[#168C78] hover:-translate-y-0.5 hover:shadow-sm',
                      inCart ? 'border-[#168C78] ring-1 ring-[#168C78]/25' : 'border-[#DCE7E3]'
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => addItemToCart(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          addItemToCart(item);
                        }
                      }}
                      className="flex-1 flex flex-col text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#168C78]/40 rounded-xl"
                    >
                      {item.image_url ? (
                        <div className="h-30 w-full bg-[#F5F7F6] overflow-hidden relative">
                          <img
                            src={item.image_url}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#172B3A]/45 to-transparent pointer-events-none" />
                          {inCart && (
                            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#168C78] text-white font-mono text-xs font-semibold shadow-xs">
                              {inCart.quantity} in order
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="px-3.5 pt-3.5 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-[#7B8790]">
                            {db.categories.find((c) => c.id === item.category_id)?.name || 'Chef Special'}
                          </span>
                          {inCart && (
                            <span className="px-1.5 py-0.5 rounded bg-[#168C78] text-white font-mono text-[11px] font-bold">
                              {inCart.quantity}x
                            </span>
                          )}
                        </div>
                      )}

                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <div className="flex items-start gap-2">
                            <span
                              className={cn(
                                'w-3.5 h-3.5 mt-0.5 rounded-xs border flex items-center justify-center shrink-0',
                                dietColor
                              )}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            </span>
                            <h4 className="font-display text-[13.5px] font-semibold text-[#172B3A] leading-snug">
                              {item.name}
                            </h4>
                          </div>
                          <p className="text-xs font-normal text-[#7B8790] mt-1 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-[#DCE7E3]/60">
                          <span className="font-mono text-[15px] font-bold text-[#172B3A] tabular-nums">
                            {formatINR(item.price)}
                          </span>
                          {inCart ? (
                            <div
                              className="inline-flex items-center gap-1 rounded-lg border border-[#168C78]/40 bg-[#DFF3ED]/60 p-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                aria-label={`Decrease ${item.name}`}
                                onClick={() => updateItemQty(item.id, -1)}
                                className="w-6 h-6 rounded-md bg-white text-[#172B3A] hover:bg-[#F5F7F6] flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-5 text-center font-mono text-xs font-bold text-[#172B3A] tabular-nums">
                                {inCart.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase ${item.name}`}
                                onClick={() => updateItemQty(item.id, 1)}
                                className="w-6 h-6 rounded-md bg-[#168C78] text-white hover:bg-[#127564] flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#168C78] transition-transform duration-150 group-hover:translate-x-0.5">
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </GlareHover>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Active Order Ticket & Settlement */}
          <div className="lg:col-span-5 xl:col-span-4 bg-white border border-[#DCE7E3] rounded-xl overflow-hidden lg:sticky lg:top-20">
            {/* Navy Folio Ticket Header */}
            <div className="bg-[#172B3A] text-white px-4 py-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#DFF3ED]">
                  {serviceType === 'room_service' ? 'In-Room Dining Folio' : 'Restaurant Table Ticket'}
                </p>
                <p className="font-mono text-base font-bold text-white truncate">
                  {selectedLocation?.code} · {selectedLocation?.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLocationGridOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
              >
                Floor Map
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Dining Mode Toggle (Table vs Room Service) */}
              <div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => switchServiceMode('table')}
                    className={cn(
                      'flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-all duration-150 active:scale-[0.98]',
                      serviceType === 'table'
                        ? 'bg-[#172B3A] text-white border-[#172B3A]'
                        : 'bg-[#F5F7F6] text-[#263746] border-[#DCE7E3] hover:border-[#168C78]/40'
                    )}
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    Dine-In Table
                  </button>
                  <button
                    type="button"
                    onClick={() => switchServiceMode('room_service')}
                    className={cn(
                      'flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-all duration-150 active:scale-[0.98]',
                      serviceType === 'room_service'
                        ? 'bg-[#168C78] text-white border-[#168C78]'
                        : 'bg-[#F5F7F6] text-[#263746] border-[#DCE7E3] hover:border-[#168C78]/40'
                    )}
                  >
                    <BedDouble className="w-3.5 h-3.5" />
                    Room Service
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Select
                    value={selectedLocation?.id || ''}
                    onChange={(e) => selectLocation(e.target.value)}
                    className="font-mono text-xs flex-1"
                    aria-label="Select Table or Room"
                  >
                    {locationsOfMode.map((loc) => {
                      const hasOpen = db.active_orders.some((o) => o.location_id === loc.id);
                      return (
                        <option key={loc.id} value={loc.id}>
                          {loc.code} · {loc.label}
                          {loc.guest_name && loc.service_type === 'room_service'
                            ? ` (${loc.guest_name})`
                            : ''}
                          {hasOpen ? ' [OPEN]' : ''}
                        </option>
                      );
                    })}
                  </Select>
                </div>
              </div>

            {/* Guest Name, Count & Meal */}
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-6">
                <Label className="mb-1">Guest / Folio</Label>
                <Input
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="h-9 text-xs"
                  placeholder="Guest name"
                />
              </div>
              <div className="col-span-3">
                <Label className="mb-1">Guests</Label>
                <div className="flex items-center h-9 border border-[#DCE7E3] rounded-lg px-1 justify-between">
                  <button
                    type="button"
                    onClick={() => setGuestCount((c) => Math.max(1, c - 1))}
                    className="p-1 text-[#7B8790] hover:text-[#172B3A] cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {guestCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuestCount((c) => Math.min(20, c + 1))}
                    className="p-1 text-[#7B8790] hover:text-[#172B3A] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="col-span-3">
                <Label className="mb-1">Meal</Label>
                <Select
                  value={mealPeriod}
                  onChange={(e) => setMealPeriod(e.target.value as MealPeriod)}
                  className="h-9 text-xs px-1.5"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="General">General</option>
                </Select>
              </div>
            </div>

            {/* Selected Order Items */}
            <div className="border-t border-b border-[#DCE7E3] py-3 max-h-64 overflow-y-auto overflow-x-hidden">
              {cartItems.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#7B8790]">
                  Tap dishes from the menu to build an order for{' '}
                  <span className="font-mono font-semibold text-[#172B3A]">
                    {selectedLocation?.code}
                  </span>
                  .
                </div>
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {cartItems.map((item) => (
                      <motion.div
                        key={item.menu_item_id}
                        layout
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#172B3A] truncate">{item.name}</p>
                          <p className="text-[11px] font-mono text-[#7B8790]">
                            {formatINR(item.unit_price)} each
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateItemQty(item.menu_item_id, -1)}
                            className="w-6 h-6 rounded border border-[#DCE7E3] flex items-center justify-center hover:bg-[#F5F7F6] active:scale-95 transition-transform cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateItemQty(item.menu_item_id, 1)}
                            className="w-6 h-6 rounded border border-[#DCE7E3] flex items-center justify-center hover:bg-[#F5F7F6] active:scale-95 transition-transform cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <span className="w-14 text-right font-mono text-xs font-semibold text-[#172B3A] tabular-nums">
                            {formatINR(item.unit_price * item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCartItem(item.menu_item_id)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#7B8790] hover:text-[#E16D65] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Discount & GST Summary */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#7B8790]">Discount</span>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'percent' | 'flat')}
                    className="h-8 w-16 text-xs px-1.5"
                  >
                    <option value="percent">%</option>
                    <option value="flat">₹</option>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Math.max(0, Number(e.target.value) || 0))}
                    className="h-8 w-20 text-right font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-between text-[#263746]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(billCalc.subtotal, true)}</span>
              </div>
              {billCalc.discountAmount > 0 && (
                <div className="flex justify-between text-[#21976F]">
                  <span>Discount Applied</span>
                  <span className="font-mono tabular-nums">
                    -{formatINR(billCalc.discountAmount, true)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#7B8790]">
                <span>
                  GST ({db.settings.gst_rate_pct}% · CGST+SGST)
                </span>
                <span className="font-mono tabular-nums">{formatINR(billCalc.gstAmount, true)}</span>
              </div>
              <div className="pt-2.5 border-t border-[#DCE7E3] flex justify-between items-baseline">
                <span className="text-[15px] font-semibold text-[#172B3A]">Final Payable</span>
                <span className="font-mono text-2xl font-bold text-[#168C78] tabular-nums">
                  <CountUp
                    to={billCalc.totalAmount}
                    duration={0.35}
                    trigger="load"
                    formatFn={(n) => formatINR(n)}
                  />
                </span>
              </div>
            </div>

            {/* Payment Method with smooth sliding indicator */}
            <div className="grid grid-cols-3 gap-2">
              {(['Cash', 'UPI', 'Card'] as PaymentMethod[]).map((method) => {
                const active = paymentMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={cn(
                      'relative py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1.5',
                      active
                        ? 'border-[#168C78] text-[#172B3A]'
                        : 'bg-white border-[#DCE7E3] text-[#7B8790] hover:text-[#263746]'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="pos-payment-active"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-[#DFF3ED]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      {method === 'UPI' && <QrCode className="w-3.5 h-3.5" />}
                      {method === 'Card' && <CreditCard className="w-3.5 h-3.5" />}
                      {method}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Primary Actions */}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={handleParkOrder}>
                <PauseCircle className="w-4 h-4" />
                Hold Order
              </Button>
              <Button
                variant="secondary"
                disabled={billCalc.totalAmount <= 0}
                onClick={() => setUpiModalOpen(true)}
              >
                <QrCode className="w-4 h-4" />
                UPI QR
              </Button>
            </div>
            <Button
              className="w-full"
              size="lg"
              disabled={cartItems.length === 0}
              onClick={handleSettleAndPrint}
            >
              <CheckCircle2 className="w-4 h-4" />
              Settle &amp; Print Bill
            </Button>
            </div>
          </div>
        </div>
      ) : (
        /* BILL HISTORY & REFUNDS TAB */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchBar
              value={historySearch}
              onChange={setHistorySearch}
              placeholder="Search bill #, table/room, or guest..."
              className="flex-1 min-w-[220px]"
            />
            <FilterDropdown
              label="Service Type"
              value={historyServiceFilter}
              onChange={setHistoryServiceFilter}
              options={[
                { value: 'all', label: 'All Services' },
                { value: 'table', label: 'Dine-In Tables' },
                { value: 'room_service', label: 'Room Service' },
              ]}
            />
            <FilterDropdown
              label="Bill Status"
              value={historyStatusFilter}
              onChange={setHistoryStatusFilter}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'completed', label: 'Completed' },
                { value: 'partially_refunded', label: 'Partially Refunded' },
                { value: 'refunded', label: 'Refunded' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
          </div>

          <DataTable
            data={filteredBills}
            columns={billColumns}
            pageSize={10}
            emptyIcon={Receipt}
            emptyTitle="No bills found"
            emptyDescription="No transactions match the current search or status filters."
          />
        </div>
      )}

      {/* Table & Room Floor Map Dialog */}
      <FormDialog
        open={locationGridOpen}
        onClose={() => setLocationGridOpen(false)}
        title={serviceType === 'table' ? 'Restaurant Dining Tables' : 'Hotel Room-Service Folio Map'}
        description="Green highlighted slots have active parked orders."
        maxWidthClass="max-w-2xl"
      >
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {locationsOfMode.map((loc) => {
            const parked = db.active_orders.find((o) => o.location_id === loc.id);
            const active = loc.id === selectedLocation?.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => selectLocation(loc.id)}
                className={cn(
                  'p-2.5 rounded-xl border text-left transition-colors cursor-pointer',
                  active
                    ? 'border-[#172B3A] bg-[#172B3A] text-white'
                    : parked
                    ? 'border-[#168C78] bg-[#DFF3ED]/70 text-[#172B3A]'
                    : 'border-[#DCE7E3] bg-white hover:bg-[#F5F7F6] text-[#263746]'
                )}
              >
                <p className="font-mono text-xs font-semibold">{loc.code}</p>
                <p className="text-[11px] opacity-80 truncate mt-0.5">
                  {parked
                    ? `${parked.items.length} items`
                    : loc.service_type === 'room_service'
                    ? loc.guest_name
                    : `${loc.capacity} seats`}
                </p>
              </button>
            );
          })}
        </div>
      </FormDialog>

      {/* Live UPI QR Modal */}
      <FormDialog
        open={upiModalOpen}
        onClose={() => setUpiModalOpen(false)}
        title="Scan to Pay via UPI"
        description={`${selectedLocation?.code} · ${guestName}`}
        maxWidthClass="max-w-sm"
      >
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="p-4 rounded-xl bg-white border border-[#DCE7E3]">
            <QRCodeSVG value={upiString} size={184} />
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-[#172B3A] tabular-nums">
              {formatINR(billCalc.totalAmount)}
            </p>
            <p className="text-xs text-[#7B8790] mt-1 font-mono">{db.settings.upi_id}</p>
          </div>
          <Button
            className="w-full"
            onClick={() => {
              setPaymentMethod('UPI');
              setUpiModalOpen(false);
            }}
          >
            Confirm UPI Selected
          </Button>
        </div>
      </FormDialog>

      {/* Printable Bill Receipt Modal */}
      <FormDialog
        open={Boolean(receiptBill)}
        onClose={() => setReceiptBill(null)}
        title={receiptBill ? `Tax Invoice · ${receiptBill.bill_number}` : 'Receipt'}
        maxWidthClass="max-w-md"
      >
        {receiptBill && (
          <div className="space-y-4 text-xs">
            <div className="text-center border-b border-dashed border-[#DCE7E3] pb-3">
              <p className="font-display text-base font-bold text-[#172B3A]">
                {db.settings.hotel_name}
              </p>
              <p className="text-[#7B8790] mt-0.5">{db.settings.address}</p>
              <p className="text-[#7B8790] font-mono mt-0.5">
                GSTIN: {db.settings.gstin} · Tel: {db.settings.phone}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[#263746]">
              <div>
                <span className="text-[#7B8790]">Bill #:</span>{' '}
                <span className="font-mono font-semibold">{receiptBill.bill_number}</span>
              </div>
              <div className="text-right">
                <span className="text-[#7B8790]">Date:</span>{' '}
                <span className="font-mono">{formatDateTime(receiptBill.created_at)}</span>
              </div>
              <div>
                <span className="text-[#7B8790]">Location:</span>{' '}
                <span className="font-mono font-semibold">{receiptBill.location_code}</span> (
                {receiptBill.service_type === 'room_service' ? 'Room Service' : 'Table'})
              </div>
              <div className="text-right">
                <span className="text-[#7B8790]">Guest:</span> {receiptBill.guest_name} (
                {receiptBill.guest_count})
              </div>
            </div>

            <table className="w-full border-t border-b border-dashed border-[#DCE7E3] py-2">
              <thead>
                <tr className="text-[#263746] border-b border-[#DCE7E3]/70">
                  <th className="py-2 text-left font-semibold">Item</th>
                  <th className="py-2 text-center font-semibold">Qty</th>
                  <th className="py-2 text-right font-semibold">Amt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]/40">
                {receiptBill.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-1.5 font-normal text-[#172B3A]">{it.item_name}</td>
                    <td className="py-1.5 text-center font-mono">{it.quantity}</td>
                    <td className="py-1.5 text-right font-mono font-semibold tabular-nums">
                      {formatINR(it.line_total, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 font-mono tabular-nums">
              <div className="flex justify-between text-[#263746]">
                <span>Subtotal</span>
                <span>{formatINR(receiptBill.subtotal, true)}</span>
              </div>
              {receiptBill.discount_amount > 0 && (
                <div className="flex justify-between text-[#21976F]">
                  <span>Discount</span>
                  <span>-{formatINR(receiptBill.discount_amount, true)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#7B8790]">
                <span>CGST ({receiptBill.gst_rate_pct / 2}%)</span>
                <span>{formatINR(receiptBill.cgst_amount, true)}</span>
              </div>
              <div className="flex justify-between text-[#7B8790]">
                <span>SGST ({receiptBill.gst_rate_pct / 2}%)</span>
                <span>{formatINR(receiptBill.sgst_amount, true)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-[#172B3A] pt-1.5 border-t border-[#DCE7E3]">
                <span>Total ({receiptBill.payment_method})</span>
                <span>{formatINR(receiptBill.total_amount)}</span>
              </div>
              {receiptBill.refunded_amount > 0 && (
                <div className="flex justify-between text-[#E16D65] font-semibold">
                  <span>Refunded</span>
                  <span>-{formatINR(receiptBill.refunded_amount)}</span>
                </div>
              )}
              {receiptBill.status === 'cancelled' && (
                <p className="text-[#E16D65] font-sans font-semibold pt-1">
                  CANCELLED: {receiptBill.cancellation_reason}
                </p>
              )}
            </div>

            {receiptBill.status === 'completed' && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3]">
                <QRCodeSVG
                  value={`upi://pay?pa=${encodeURIComponent(db.settings.upi_id)}&pn=${encodeURIComponent(
                    db.settings.hotel_name
                  )}&am=${receiptBill.net_amount.toFixed(2)}&cu=INR`}
                  size={56}
                />
                <div className="text-[11px] text-[#7B8790]">
                  <p className="font-semibold text-[#172B3A]">UPI Payment Reference</p>
                  <p className="font-mono">{db.settings.upi_id}</p>
                </div>
              </div>
            )}

            <p className="text-center text-[11px] text-[#7B8790] pt-1">
              {db.settings.receipt_footer}
            </p>

            <div className="flex justify-end gap-2 pt-2 no-print">
              <Button variant="outline" onClick={() => setReceiptBill(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Receipt
              </Button>
            </div>
          </div>
        )}
      </FormDialog>

      {/* Cancel Bill Modal */}
      <FormDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel Bill ${cancelTarget?.bill_number || ''}`}
        description="Cancelling voids this bill from net sales and records an audit event."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4">
          <div>
            <Label htmlFor="cancel-reason" required>
              Cancellation Reason
            </Label>
            <Textarea
              id="cancel-reason"
              rows={3}
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                setCancelError(undefined);
              }}
              placeholder="e.g., Duplicate KOT entered, guest shifted table..."
            />
            <FieldError message={cancelError} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep Bill
            </Button>
            <Button type="submit" variant="danger">
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Issue Refund Modal */}
      <FormDialog
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Issue Refund · ${refundTarget?.bill_number || ''}`}
        description={`Remaining net refundable amount: ${formatINR(refundTarget?.net_amount || 0)}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmRefund} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="refund-amt" required>
                Refund Amount (₹)
              </Label>
              <Input
                id="refund-amt"
                type="number"
                step="0.01"
                value={refundAmount}
                onChange={(e) => {
                  setRefundAmount(e.target.value);
                  setRefundError(undefined);
                }}
                className="font-mono"
              />
            </div>
            <div>
              <Label htmlFor="refund-method" required>
                Refund Method
              </Label>
              <Select
                id="refund-method"
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value as PaymentMethod)}
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="refund-reason" required>
              Refund Reason
            </Label>
            <Textarea
              id="refund-reason"
              rows={2}
              value={refundReason}
              onChange={(e) => {
                setRefundReason(e.target.value);
                setRefundError(undefined);
              }}
              placeholder="e.g., Dish returned, billing adjustment..."
            />
          </div>
          <FieldError message={refundError} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Process Refund</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
