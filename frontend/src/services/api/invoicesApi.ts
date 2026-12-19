import type { Invoice } from '../../types/domain';
import { apiRequest, unwrapList } from './apiClient';

type BackendInvoice = Invoice & { attachment_url?: string | null };

function mapInvoice(inv: BackendInvoice): Invoice {
  const { attachment_url, ...rest } = inv;
  return {
    ...rest,
    attachment_data_url: inv.attachment_data_url || attachment_url || undefined,
  };
}

async function dataUrlToFile(dataUrl: string, filenameBase = 'invoice'): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const mime = blob.type || 'image/jpeg';
  const ext =
    mime === 'application/pdf'
      ? 'pdf'
      : mime === 'image/png'
        ? 'png'
        : mime === 'image/webp'
          ? 'webp'
          : 'jpg';
  return new File([blob], `${filenameBase}.${ext}`, { type: mime });
}

export const invoicesApi = {
  getInvoices: async (): Promise<Invoice[]> => {
    const res = await apiRequest<BackendInvoice[] | { results: BackendInvoice[] }>(
      '/invoices/?page_size=250'
    );
    return unwrapList(res).map(mapInvoice);
  },

  createInvoice: async (payload: {
    supplier_id: string;
    supplier_name: string;
    invoice_number: string;
    invoice_date: string;
    tax_amount: number;
    capture_method: 'manual' | 'upload' | 'camera';
    attachment_data_url?: string;
    attachment_file?: File;
    notes?: string;
    items: { item_name: string; quantity: number; unit: string; unit_price: number }[];
  }): Promise<Invoice> => {
    let fileToUpload = payload.attachment_file;
    if (!fileToUpload && payload.attachment_data_url?.startsWith('data:')) {
      fileToUpload = await dataUrlToFile(
        payload.attachment_data_url,
        `invoice-${payload.invoice_number || Date.now()}`
      );
    }

    if (fileToUpload) {
      const fd = new FormData();
      fd.append('supplier_id', payload.supplier_id);
      fd.append('invoice_number', payload.invoice_number);
      fd.append('invoice_date', payload.invoice_date);
      fd.append('tax_amount', String(payload.tax_amount));
      fd.append('capture_method', payload.capture_method);
      if (payload.notes) fd.append('notes', payload.notes);
      fd.append('items', JSON.stringify(payload.items));
      fd.append('file', fileToUpload);
      const created = await apiRequest<BackendInvoice>('/invoices/upload/', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      return mapInvoice(created);
    }

    const created = await apiRequest<BackendInvoice>('/invoices/', {
      method: 'POST',
      body: {
        supplier_id: payload.supplier_id,
        invoice_number: payload.invoice_number,
        invoice_date: payload.invoice_date,
        tax_amount: payload.tax_amount,
        capture_method: payload.capture_method,
        notes: payload.notes || '',
        items: payload.items,
      },
    });
    return mapInvoice(created);
  },
};
