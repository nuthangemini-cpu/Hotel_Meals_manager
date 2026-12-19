import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Award,
  Phone,
  Plus,
  Scale,
  Truck,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import {
  buildSupplierComparisonMatrix,
  type SupplierComparisonRow,
} from '../../lib/financeEngine';
import { formatDisplayDate, formatINR, toISODate } from '../../lib/formatters';
import { supplierFormSchema, supplierQuoteSchema } from '../../lib/schemas';
import { SearchBar, StatCard, StatusBadge } from '../common/CommonWidgets';
import { SpotlightCard } from '../reactbits/SpotlightCard';
import {
  Button,
  FieldError,
  FormDialog,
  Input,
  Label,
  SegmentedTabs,
  Select,
} from '../ui/Primitives';

type SupplierFormValues = {
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  category: string;
  address?: string;
};

type QuoteFormValues = {
  supplier_id: string;
  item_name: string;
  unit: string;
  quoted_price: number;
  last_purchase_price: number;
  effective_date: string;
  notes?: string;
};

export function SuppliersModule() {
  const { db, addSupplier, upsertSupplierQuote } = useHotel();
  const todayISO = toISODate();

  const [tab, setTab] = useState<'comparison' | 'directory'>('comparison');
  const [search, setSearch] = useState('');
  const [onlyOverpriced, setOnlyOverpriced] = useState(false);

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  const comparison = useMemo(() => buildSupplierComparisonMatrix(db), [db]);

  const filteredComparison = useMemo(() => {
    const q = search.trim().toLowerCase();
    return comparison.rows.filter((r) => {
      if (onlyOverpriced && r.isCheapest) return false;
      if (
        q &&
        !r.itemName.toLowerCase().includes(q) &&
        !r.supplierName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [comparison.rows, search, onlyOverpriced]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.contact_person.toLowerCase().includes(q)
    );
  }, [db.suppliers, search]);

  const supplierForm = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierFormSchema) as never,
    defaultValues: {
      name: '',
      contact_person: '',
      phone: '',
      email: '',
      category: 'Vegetables & Produce',
      address: '',
    },
  });

  const quoteForm = useForm<QuoteFormValues>({
    resolver: zodResolver(supplierQuoteSchema) as never,
    defaultValues: {
      supplier_id: db.suppliers[0]?.id || '',
      item_name: '',
      unit: 'kg',
      quoted_price: 0,
      last_purchase_price: 0,
      effective_date: todayISO,
      notes: '',
    },
  });

  const onAddSupplier = (vals: SupplierFormValues) => {
    addSupplier({
      name: vals.name,
      contact_person: vals.contact_person,
      phone: vals.phone,
      email: vals.email,
      category: vals.category,
      address: vals.address || '',
    });
    supplierForm.reset();
    setSupplierModalOpen(false);
  };

  const onSaveQuote = (vals: QuoteFormValues) => {
    upsertSupplierQuote({
      supplier_id: vals.supplier_id,
      item_name: vals.item_name,
      unit: vals.unit,
      quoted_price: Number(vals.quoted_price),
      last_purchase_price: Number(vals.last_purchase_price),
      effective_date: vals.effective_date,
      notes: vals.notes,
    });
    quoteForm.reset({
      supplier_id: db.suppliers[0]?.id || '',
      item_name: '',
      unit: 'kg',
      quoted_price: 0,
      last_purchase_price: 0,
      effective_date: todayISO,
      notes: '',
    });
    setQuoteModalOpen(false);
  };

  const openQuickQuote = (row?: SupplierComparisonRow) => {
    quoteForm.reset({
      supplier_id: row?.supplierId || db.suppliers[0]?.id || '',
      item_name: row?.itemName || '',
      unit: row?.unit || 'kg',
      quoted_price: row?.quotedPrice || 0,
      last_purchase_price: row?.lastPurchasePrice || 0,
      effective_date: todayISO,
      notes: '',
    });
    setQuoteModalOpen(true);
  };

  const uniqueItemsCount = new Set(comparison.rows.map((r) => r.itemName.toLowerCase())).size;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Active Suppliers"
          value={String(db.suppliers.length)}
          animatedValue={db.suppliers.length}
          subtitle="Verified hospitality vendors"
          icon={Truck}
          tone="teal"
        />
        <StatCard
          title="Benchmarked Items"
          value={String(uniqueItemsCount)}
          animatedValue={uniqueItemsCount}
          subtitle={`${db.supplier_quotes.length} active quotations`}
          icon={Scale}
          tone="neutral"
        />
        <StatCard
          title="Potential Cycle Savings"
          value={formatINR(comparison.potentialMonthlySavings)}
          animatedValue={comparison.potentialMonthlySavings}
          formatValue={(n) => formatINR(n)}
          subtitle="Extra spend avoidable by switching to cheapest quotes"
          icon={Award}
          tone="success"
        />
      </div>

      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'comparison', label: 'Price Comparison Matrix', count: comparison.rows.length },
            { id: 'directory', label: 'Supplier Directory', count: db.suppliers.length },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setSupplierModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Add Supplier
          </Button>
          <Button size="sm" onClick={() => openQuickQuote()}>
            <Plus className="w-3.5 h-3.5" />
            Enter Product Price
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search ingredient, item, or supplier name..."
          className="flex-1 min-w-[220px]"
        />
        {tab === 'comparison' && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#263746] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyOverpriced}
              onChange={(e) => setOnlyOverpriced(e.target.checked)}
              className="rounded border-[#DCE7E3] text-[#168C78] focus:ring-[#168C78]"
            />
            Show only higher-priced quotes
          </label>
        )}
      </div>

      {tab === 'comparison' ? (
        <div className="bg-white border border-[#DCE7E3] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] text-[#263746] font-semibold tracking-wide">
                  <th className="px-4 py-3">Item Name</th>
                  <th className="px-4 py-3">Supplier Name</th>
                  <th className="px-4 py-3 text-right">Quoted Price</th>
                  <th className="px-4 py-3 text-right">Cheapest Price</th>
                  <th className="px-4 py-3 text-right">Price Difference</th>
                  <th className="px-4 py-3 text-right">Last Purchase</th>
                  <th className="px-4 py-3">Indicator</th>
                  <th className="px-4 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]/70">
                {filteredComparison.map((row) => (
                  <tr
                    key={row.quoteId}
                    className={
                      row.isCheapest
                        ? 'h-12 bg-[#DFF3ED]/22 hover:bg-[#DFF3ED]/40 transition-colors'
                        : 'h-12 hover:bg-[#F5F7F6]/60 transition-colors'
                    }
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#172B3A]">{row.itemName}</p>
                      <p className="text-xs font-normal text-[#7B8790]">per {row.unit}</p>
                    </td>
                    <td className="px-4 py-3 text-[#263746] font-medium">{row.supplierName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#172B3A]">
                      {formatINR(row.quotedPrice, true)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#21976F]">
                      {formatINR(row.cheapestPrice, true)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {row.priceDifference === 0 ? (
                        <span className="font-medium text-[#21976F]">₹0.00</span>
                      ) : (
                        <span className="text-[#E16D65] font-bold">
                          +{formatINR(row.priceDifference, true)} ({row.extraSpendPct}%)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#7B8790]">
                      {formatINR(row.lastPurchasePrice, true)}
                    </td>
                    <td className="px-4 py-3">
                      {row.isCheapest ? (
                        <StatusBadge tone="success" label="Cheapest" icon={Award} />
                      ) : (
                        <StatusBadge
                          tone="danger"
                          label={`+${formatINR(row.priceDifference)} extra`}
                          icon={AlertTriangle}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="ghost" onClick={() => openQuickQuote(row)}>
                        Update
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map((sup) => {
            const supPurchases = db.expenses.filter((e) => e.supplier_id === sup.id);
            const totalSpent = supPurchases.reduce((s, e) => s + e.total_amount, 0);
            return (
              <SpotlightCard
                key={sup.id}
                theme="light"
                spotlightColor="#168C78"
                intensity={0.09}
                borderGlow={0.45}
                className="p-5 flex flex-col justify-between space-y-4 transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                        {sup.name}
                      </h3>
                      <p className="text-xs font-medium text-[#168C78] mt-0.5">{sup.category}</p>
                    </div>
                    <StatusBadge tone="success" label="Active" />
                  </div>
                  <div className="mt-3 space-y-1.5 text-[13px] font-normal text-[#263746]">
                    <p>Contact: {sup.contact_person}</p>
                    <p className="flex items-center gap-1.5 font-mono text-xs text-[#7B8790]">
                      <Phone className="w-3.5 h-3.5" />
                      {sup.phone}
                    </p>
                    {sup.address && <p className="text-xs text-[#7B8790]">{sup.address}</p>}
                  </div>
                </div>
                <div className="pt-3 border-t border-[#DCE7E3] flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[#7B8790]">Historical Spend: </span>
                    <span className="font-mono font-bold text-[#172B3A]">
                      {formatINR(totalSpent)}
                    </span>
                  </div>
                  <span className="text-[#7B8790] font-mono font-medium">
                    {supPurchases.length} orders
                  </span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}

      {/* Add Supplier Modal */}
      <FormDialog
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Add New Supplier"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={supplierForm.handleSubmit(onAddSupplier)} className="space-y-4">
          <div>
            <Label htmlFor="sup-name" required>
              Supplier Name
            </Label>
            <Input id="sup-name" {...supplierForm.register('name')} />
            <FieldError message={supplierForm.formState.errors.name?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sup-contact" required>
                Contact Person
              </Label>
              <Input id="sup-contact" {...supplierForm.register('contact_person')} />
              <FieldError message={supplierForm.formState.errors.contact_person?.message} />
            </div>
            <div>
              <Label htmlFor="sup-phone" required>
                Phone Number
              </Label>
              <Input id="sup-phone" {...supplierForm.register('phone')} />
              <FieldError message={supplierForm.formState.errors.phone?.message} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sup-cat" required>
                Supply Category
              </Label>
              <Input id="sup-cat" {...supplierForm.register('category')} />
              <FieldError message={supplierForm.formState.errors.category?.message} />
            </div>
            <div>
              <Label htmlFor="sup-email">Email</Label>
              <Input id="sup-email" type="email" {...supplierForm.register('email')} />
              <FieldError message={supplierForm.formState.errors.email?.message} />
            </div>
          </div>
          <div>
            <Label htmlFor="sup-addr">Address</Label>
            <Input id="sup-addr" {...supplierForm.register('address')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setSupplierModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Supplier</Button>
          </div>
        </form>
      </FormDialog>

      {/* Add / Update Product Quotation Modal */}
      <FormDialog
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        title="Enter Supplier Product Quotation"
        description="Updates the live comparison matrix and cheapest-vendor indicator."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={quoteForm.handleSubmit(onSaveQuote)} className="space-y-4">
          <div>
            <Label htmlFor="sq-sup" required>
              Supplier
            </Label>
            <Select id="sq-sup" {...quoteForm.register('supplier_id')}>
              {db.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Label htmlFor="sq-item" required>
                Item Name
              </Label>
              <Input
                id="sq-item"
                placeholder="e.g., Malai Paneer (Fresh Block)"
                {...quoteForm.register('item_name')}
              />
              <FieldError message={quoteForm.formState.errors.item_name?.message} />
            </div>
            <div>
              <Label htmlFor="sq-unit" required>
                Unit
              </Label>
              <Input id="sq-unit" placeholder="kg / litre" {...quoteForm.register('unit')} />
              <FieldError message={quoteForm.formState.errors.unit?.message} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="sq-price" required>
                Quoted (₹)
              </Label>
              <Input
                id="sq-price"
                type="number"
                step="0.01"
                {...quoteForm.register('quoted_price')}
              />
              <FieldError message={quoteForm.formState.errors.quoted_price?.message} />
            </div>
            <div>
              <Label htmlFor="sq-last" required>
                Last Paid (₹)
              </Label>
              <Input
                id="sq-last"
                type="number"
                step="0.01"
                {...quoteForm.register('last_purchase_price')}
              />
            </div>
            <div>
              <Label htmlFor="sq-date" required>
                Effective Date
              </Label>
              <Input id="sq-date" type="date" {...quoteForm.register('effective_date')} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setQuoteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Quotation</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
