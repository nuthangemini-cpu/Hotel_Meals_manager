import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Info,
  Plus,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { useHotel } from '../../context/HotelContext';
import { formatDisplayDate, formatINR, toISODate } from '../../lib/formatters';
import { invoiceFormSchema } from '../../lib/schemas';
import type { Invoice } from '../../types/domain';
import { FadeContent } from '../reactbits/FadeContent';
import { SearchBar, StatusBadge } from '../common/CommonWidgets';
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
} from '../ui/Primitives';

interface DraftLine {
  item_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
}

export function InvoicesModule() {
  const { db, createInvoice, notify } = useHotel();
  const todayISO = toISODate();

  const [tab, setTab] = useState<'history' | 'manual' | 'upload' | 'camera'>('history');
  const [search, setSearch] = useState('');
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  // Form state shared across Manual / Upload / Camera submission
  const [supplierId, setSupplierId] = useState(db.suppliers[0]?.id || '');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayISO);
  const [taxAmount, setTaxAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState<string | undefined>();
  const [captureMethod, setCaptureMethod] = useState<'manual' | 'upload' | 'camera'>('manual');
  const [lines, setLines] = useState<DraftLine[]>([
    { item_name: '', quantity: 1, unit: 'kg', unit_price: 0 },
  ]);
  const [formError, setFormError] = useState<string | undefined>();

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | undefined>();

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (tab !== 'camera') {
      stopCamera();
    }
    return () => stopCamera();
  }, [tab]);

  const startCamera = async () => {
    setCameraError(undefined);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser context. Use File Upload or Manual Entry.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera permission was declined or no camera was found. You can upload an invoice image below instead.');
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setAttachmentUrl(dataUrl);
    setCaptureMethod('camera');
    stopCamera();
    notify({
      type: 'info',
      title: 'Invoice image captured',
      description: 'Complete supplier & item fields below. Prepared for future backend OCR extraction.',
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachmentUrl(reader.result);
        setCaptureMethod('upload');
        notify({
          type: 'info',
          title: 'Invoice file attached',
          description: `${file.name} attached. Enter itemized details to save.`,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const draftSubtotal = lines.reduce(
    (s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0),
    0
  );
  const draftTotal = draftSubtotal + (Number(taxAmount) || 0);

  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = invoiceFormSchema.safeParse({
      supplier_id: supplierId,
      invoice_number: invoiceNumber,
      invoice_date: invoiceDate,
      tax_amount: taxAmount,
      notes,
      items: lines,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check invoice fields.');
      return;
    }

    const sup = db.suppliers.find((s) => s.id === parsed.data.supplier_id);
    createInvoice({
      supplier_id: parsed.data.supplier_id,
      supplier_name: sup?.name || 'Supplier',
      invoice_number: parsed.data.invoice_number,
      invoice_date: parsed.data.invoice_date,
      tax_amount: parsed.data.tax_amount,
      capture_method: captureMethod,
      attachment_data_url: attachmentUrl,
      notes: parsed.data.notes,
      items: parsed.data.items,
    });

    setFormError(undefined);
    setInvoiceNumber('');
    setNotes('');
    setTaxAmount('0');
    setAttachmentUrl(undefined);
    setLines([{ item_name: '', quantity: 1, unit: 'kg', unit_price: 0 }]);
    setTab('history');
  };

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.invoices.filter(
      (inv) =>
        !q ||
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.supplier_name.toLowerCase().includes(q)
    );
  }, [db.invoices, search]);

  const columns: TableColumn<Invoice>[] = [
    {
      key: 'invoice_number',
      header: 'Invoice #',
      sortValue: (i) => i.invoice_number,
      render: (i) => (
        <div>
          <p className="font-mono text-[13px] font-semibold text-[#172B3A]">{i.invoice_number}</p>
          <p className="text-xs font-normal text-[#7B8790] font-mono">
            {formatDisplayDate(i.invoice_date)}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      sortValue: (i) => i.supplier_name,
      render: (i) => (
        <div>
          <p className="text-[13px] font-semibold text-[#172B3A]">{i.supplier_name}</p>
          <p className="text-xs font-normal text-[#7B8790]">{i.items.length} line items</p>
        </div>
      ),
    },
    {
      key: 'method',
      header: 'Capture Method',
      render: (i) => (
        <StatusBadge
          tone={i.capture_method === 'manual' ? 'neutral' : 'teal'}
          label={
            i.capture_method === 'camera'
              ? 'Camera Capture'
              : i.capture_method === 'upload'
              ? 'File Upload'
              : 'Manual Entry'
          }
        />
      ),
    },
    {
      key: 'ocr',
      header: 'Verification Status',
      render: (i) => (
        <StatusBadge
          tone={i.ocr_status === 'manual_verified' ? 'success' : 'warning'}
          label={
            i.ocr_status === 'manual_verified' ? 'Verified' : 'Queued for OCR API'
          }
        />
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (i) => i.total_amount,
      render: (i) => (
        <span className="font-mono text-[13.5px] font-bold text-[#172B3A] tabular-nums">
          {formatINR(i.total_amount, true)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Preview',
      align: 'right',
      render: (i) => (
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewInvoice(i);
          }}
        >
          <Eye className="w-3.5 h-3.5" />
          Preview
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          value={tab}
          onChange={(next) => {
            setTab(next);
            if (next === 'manual') setCaptureMethod('manual');
            if (next === 'upload') setCaptureMethod('upload');
            if (next === 'camera') setCaptureMethod('camera');
          }}
          options={[
            { id: 'history', label: 'Invoice History', count: db.invoices.length },
            { id: 'manual', label: 'Manual Entry' },
            { id: 'upload', label: 'Upload Invoice' },
            { id: 'camera', label: 'Camera Capture' },
          ]}
        />
      </div>

      {tab === 'history' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search invoice # or supplier..."
              className="flex-1 min-w-[220px]"
            />
            <Button size="sm" onClick={() => setTab('manual')}>
              <Plus className="w-3.5 h-3.5" />
              New Invoice
            </Button>
          </div>
          <DataTable
            data={filteredInvoices}
            columns={columns}
            pageSize={10}
            emptyIcon={FileSpreadsheet}
            emptyTitle="No invoices recorded"
            emptyDescription="Upload, capture, or manually log supplier invoices."
            emptyActionLabel="Add Invoice"
            onEmptyAction={() => setTab('manual')}
            onRowClick={(inv) => setPreviewInvoice(inv)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Capture / Upload Panel when in camera or upload mode */}
          {(tab === 'camera' || tab === 'upload') && (
            <FadeContent className="lg:col-span-5 bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-4">
              <div>
                <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
                  {tab === 'camera' ? 'Camera Invoice Capture' : 'Upload Supplier Invoice'}
                </h3>
                <p className="text-xs font-normal text-[#7B8790] mt-0.5">
                  Prepared for future Django backend OCR extraction pipeline.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3] flex items-start gap-2 text-xs text-[#263746]">
                <Info className="w-4 h-4 text-[#168C78] shrink-0 mt-0.5" />
                <span>
                  Captured images are stored with the invoice record and marked as{' '}
                  <strong className="font-semibold">Queued for OCR API</strong>. Complete the itemized breakdown beside to post values immediately.
                </span>
              </div>

              {tab === 'camera' ? (
                <div className="space-y-3">
                  <div className="aspect-[4/3] rounded-xl border border-[#DCE7E3] bg-[#172B3A] overflow-hidden flex items-center justify-center relative">
                    {attachmentUrl ? (
                      <img
                        src={attachmentUrl}
                        alt="Captured invoice"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                    )}
                    {!cameraActive && !attachmentUrl && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80 p-4 text-center">
                        <Camera className="w-8 h-8 mb-2 opacity-80" />
                        <p className="text-xs">Start camera to photograph a supplier bill</p>
                      </div>
                    )}
                  </div>
                  <canvas ref={canvasRef} className="hidden" />
                  {cameraError && <p className="text-xs text-[#E16D65]">{cameraError}</p>}

                  <div className="flex flex-wrap gap-2">
                    {!cameraActive && !attachmentUrl && (
                      <Button onClick={startCamera}>
                        <Camera className="w-4 h-4" />
                        Start Camera
                      </Button>
                    )}
                    {cameraActive && (
                      <Button onClick={captureSnapshot}>
                        <CheckCircle2 className="w-4 h-4" />
                        Capture Snapshot
                      </Button>
                    )}
                    {attachmentUrl && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setAttachmentUrl(undefined);
                          startCamera();
                        }}
                      >
                        Retake Photo
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block border-2 border-dashed border-[#DCE7E3] hover:border-[#168C78] rounded-xl p-6 text-center cursor-pointer transition-colors bg-[#F5F7F6]/60">
                    <Upload className="w-6 h-6 text-[#168C78] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-[#172B3A]">
                      Click to upload invoice image
                    </p>
                    <p className="text-[11px] text-[#7B8790] mt-1">PNG or JPG up to 5 MB</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {attachmentUrl && (
                    <div className="border border-[#DCE7E3] rounded-xl overflow-hidden bg-[#F5F7F6] p-2">
                      <img
                        src={attachmentUrl}
                        alt="Uploaded invoice preview"
                        className="max-h-60 mx-auto object-contain rounded"
                      />
                    </div>
                  )}
                </div>
              )}
            </FadeContent>
          )}

          {/* Invoice Line-Item Entry Form */}
          <form
            onSubmit={handleSaveInvoice}
            className={`${
              tab === 'manual' ? 'lg:col-span-12' : 'lg:col-span-7'
            } bg-white border border-[#DCE7E3] rounded-xl p-5 space-y-4`}
          >
            <h3 className="font-sans text-[15px] font-semibold text-[#172B3A]">
              Invoice Details &amp; Line Items
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="inv-sup" required>
                  Supplier
                </Label>
                <Select
                  id="inv-sup"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  {db.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="inv-num" required>
                  Invoice Number
                </Label>
                <Input
                  id="inv-num"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="e.g., NHD-4425"
                />
              </div>
              <div>
                <Label htmlFor="inv-date" required>
                  Invoice Date
                </Label>
                <Input
                  id="inv-date"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="mb-0">Purchase Items</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      { item_name: '', quantity: 1, unit: 'kg', unit_price: 0 },
                    ])
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Row
                </Button>
              </div>

              <div className="border border-[#DCE7E3] rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] text-[#263746] tracking-wide">
                      <th className="px-3 py-2.5 font-semibold">Item Name</th>
                      <th className="px-2 py-2.5 font-semibold w-20">Qty</th>
                      <th className="px-2 py-2.5 font-semibold w-20">Unit</th>
                      <th className="px-2 py-2.5 font-semibold w-28">Unit Price</th>
                      <th className="px-3 py-2.5 font-semibold text-right w-28">Total</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE7E3]">
                    {lines.map((line, idx) => {
                      const rowTotal = (Number(line.quantity) || 0) * (Number(line.unit_price) || 0);
                      return (
                        <tr key={idx}>
                          <td className="p-2">
                            <Input
                              value={line.item_name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, item_name: val } : l))
                                );
                              }}
                              placeholder="Ingredient / item"
                              className="h-8 text-xs"
                            />
                          </td>
                          <td className="p-2">
                            <Input
                              type="number"
                              step="0.01"
                              value={line.quantity}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, quantity: val } : l))
                                );
                              }}
                              className="h-8 text-xs font-mono"
                            />
                          </td>
                          <td className="p-2">
                            <Input
                              value={line.unit}
                              onChange={(e) => {
                                const val = e.target.value;
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, unit: val } : l))
                                );
                              }}
                              className="h-8 text-xs"
                            />
                          </td>
                          <td className="p-2">
                            <Input
                              type="number"
                              step="0.01"
                              value={line.unit_price}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setLines((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, unit_price: val } : l))
                                );
                              }}
                              className="h-8 text-xs font-mono"
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                            {formatINR(rowTotal, true)}
                          </td>
                          <td className="p-2 text-center">
                            {lines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-[#7B8790] hover:text-[#E16D65] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <Label htmlFor="inv-notes">Notes</Label>
                <Textarea
                  id="inv-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Receiving bay remarks or payment reference..."
                />
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F7F6] border border-[#DCE7E3] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#7B8790]">Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(draftSubtotal, true)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#7B8790]">GST / Tax (₹)</span>
                  <Input
                    type="number"
                    step="0.01"
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(e.target.value)}
                    className="h-8 w-28 text-right font-mono text-xs"
                  />
                </div>
                <div className="flex justify-between pt-2 border-t border-[#DCE7E3] font-semibold text-sm text-[#172B3A]">
                  <span>Total Amount</span>
                  <span className="font-mono text-base font-bold text-[#168C78] tabular-nums">
                    {formatINR(draftTotal, true)}
                  </span>
                </div>
              </div>
            </div>

            <FieldError message={formError} />

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTab('history')}>
                Cancel
              </Button>
              <Button type="submit">Save Invoice</Button>
            </div>
          </form>
        </div>
      )}

      {/* Polished Invoice Preview Modal */}
      <FormDialog
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        title={previewInvoice ? `Supplier Invoice · ${previewInvoice.invoice_number}` : 'Invoice'}
        maxWidthClass="max-w-2xl"
      >
        {previewInvoice && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#172B3A] text-white p-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium text-[#DFF3ED]">Supplier Tax Invoice</p>
                <p className="font-display text-base font-bold text-white mt-0.5">
                  {previewInvoice.supplier_name}
                </p>
                <p className="text-xs font-normal text-white/75 mt-1">
                  Billed to: {db.settings.hotel_name} ({db.settings.gstin})
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold text-white">
                  #{previewInvoice.invoice_number}
                </p>
                <p className="font-mono text-xs text-white/75 mt-0.5">
                  {formatDisplayDate(previewInvoice.invoice_date)}
                </p>
              </div>
            </div>

            {previewInvoice.attachment_data_url && (
              <div className="p-2 rounded-lg bg-[#F5F7F6] border border-[#DCE7E3]">
                <img
                  src={previewInvoice.attachment_data_url}
                  alt="Attached supplier invoice"
                  className="max-h-56 mx-auto object-contain rounded"
                />
              </div>
            )}

            <table className="w-full border border-[#DCE7E3] rounded-lg overflow-hidden text-[13px]">
              <thead>
                <tr className="bg-[#F5F7F6] border-b border-[#DCE7E3] text-[12px] font-semibold text-[#263746] tracking-wide">
                  <th className="px-3 py-2.5 text-left">Item</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit Price</th>
                  <th className="px-3 py-2.5 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E3]">
                {previewInvoice.items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-3 py-2.5 font-medium text-[#172B3A]">{it.item_name}</td>
                    <td className="px-3 py-2.5 text-right font-mono">
                      {it.quantity} {it.unit}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono">
                      {formatINR(it.unit_price, true)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-[#172B3A]">
                      {formatINR(it.line_total, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex flex-col items-end space-y-1 font-mono tabular-nums">
              <div className="flex justify-between w-52">
                <span className="text-[#7B8790]">Subtotal</span>
                <span>{formatINR(previewInvoice.subtotal, true)}</span>
              </div>
              <div className="flex justify-between w-52">
                <span className="text-[#7B8790]">Tax</span>
                <span>{formatINR(previewInvoice.tax_amount, true)}</span>
              </div>
              <div className="flex justify-between w-52 pt-1.5 border-t border-[#DCE7E3] text-sm font-bold text-[#172B3A]">
                <span>Total</span>
                <span className="text-[#168C78]">{formatINR(previewInvoice.total_amount, true)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 no-print">
              <Button variant="outline" onClick={() => setPreviewInvoice(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print Invoice
              </Button>
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
