import { api } from './api';
export async function downloadInvoice(id: string, invoiceNumber: string) {
  const { data } = await api.get(`/orders/${id}/invoice`, { responseType: 'blob' });
  const url = URL.createObjectURL(data); const link = document.createElement('a');
  link.href = url; link.download = `${invoiceNumber}.pdf`; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
