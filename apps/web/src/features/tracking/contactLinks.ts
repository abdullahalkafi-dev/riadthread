/** Which contact link was pressed, if it was one. */
export function contactEvent(href: string): 'whatsapp_click' | 'phone_click' | 'email_click' | null {
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)) return 'whatsapp_click';
  if (href.startsWith('tel:')) return 'phone_click';
  if (href.startsWith('mailto:')) return 'email_click';
  return null;
}
