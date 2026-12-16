import { describe, expect, it } from 'vitest';
import { confirmationMail, notificationMail, type EnquiryMail } from './email.templates';

const enquiry: EnquiryMail = {
  ref: 'RT-1',
  business: 'Shop',
  name: 'Sam',
  email: 'sam@example.com',
  city: 'Leeds',
  message: '',
  items: [
    { name: 'Djellaba', code: 'A', sizes: [], qty: 5, price: 21.85 },
    { name: 'Gandora', code: 'B', sizes: [], qty: 2 },
  ],
  qtyTotal: 7,
  dashboardUrl: 'https://example.com',
};

describe('enquiry e-mails', () => {
  it('shows the owner the price of each line, the total and the city', () => {
    const { html, text } = notificationMail(enquiry);
    for (const body of [html, text]) {
      expect(body).toContain('£21.85 each = £109.25');
      expect(body).toContain('Estimated total £109.25');
      expect(body).toContain('1 style has no price set');
    }
    expect(html).toContain('Leeds');
  });

  it('keeps prices out of the confirmation sent to the customer', () => {
    const { html, text } = confirmationMail(enquiry);
    expect(html + text).not.toContain('£');
  });
});
