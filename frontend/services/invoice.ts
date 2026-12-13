import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { api } from './api';
export async function downloadInvoice(id: string, invoiceNumber: string) {
  const { data } = await api.get(`/orders/${id}/invoice`, { responseType: 'arraybuffer' });
  const file = new File(Paths.cache, `${invoiceNumber}.pdf`);
  file.write(new Uint8Array(data));
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf' });
  else throw new Error(`Invoice saved to ${file.uri}. Sharing is unavailable on this device.`);
}
