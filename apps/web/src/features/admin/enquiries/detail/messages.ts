import { formatWeight } from '@riad/shared';
import { formatPrice } from '@/lib/price';
import type { EnquiryDetail } from '@/types/api';
import { whatsappNumber } from '../contactLinks';

const first = (e: EnquiryDetail) => e.contact.name.split(' ')[0] || e.contact.name;

function lines(e: EnquiryDetail): string[] {
  return e.items.map((i) => {
    const price = i.price ? ` at ${formatPrice(i.price)} each = ${formatPrice(i.price * i.qty)}` : '';
    return `- ${i.name}${i.colour ? ` (${i.colour})` : ''}: ${i.qty} pcs${price}`;
  });
}

function totals(e: EnquiryDetail): string[] {
  const total = e.items.reduce((n, i) => n + (i.price ?? 0) * i.qty, 0);
  return [
    e.weightGrams > 0 ? `Total weight: about ${formatWeight(e.weightGrams)}` : '',
    total > 0 ? `Total: ${formatPrice(total)} (before delivery)` : '',
  ].filter(Boolean);
}

export function quotationText(e: EnquiryDetail): string {
  return [
    `Hi ${first(e)}, thank you for your enquiry ${e.ref}. Here is your quotation:`,
    '',
    ...lines(e),
    '',
    ...totals(e),
    '',
    'Let me know if you would like to go ahead, or change anything.',
    'Riad Threads',
  ].join('\n');
}

export function confirmationText(e: EnquiryDetail): string {
  return [
    `Hi ${first(e)}, this is to confirm your order (ref ${e.ref}):`,
    '',
    ...lines(e),
    '',
    ...totals(e),
    '',
    'Thank you for your order. We will be in touch about payment and delivery.',
    'Riad Threads',
  ].join('\n');
}

export const whatsappTo = (phone: string, text: string) => `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`;
export const mailTo = (email: string, subject: string, text: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
