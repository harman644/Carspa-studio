export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const digits = (rawPhone || '').replace(/[^0-9]/g, '');
  const encoded = encodeURIComponent(message);
  if (!digits) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  const cleanEmail = email && !email.includes('[') ? email : '';
  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const locale = symbol.includes('₹') || symbol.toUpperCase() === 'INR' ? 'en-IN' : undefined;
  if (!Number.isFinite(amount) || amount <= 0) {
    return `${symbol}0.00`;
  }
  return `${symbol}${amount.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPackagePrice(price: number, symbol = '₹'): string {
  const locale = symbol.includes('₹') || symbol.toUpperCase() === 'INR' ? 'en-IN' : undefined;
  if (!Number.isFinite(price) || price <= 0) {
    return 'Quote on Request';
  }
  return `${symbol}${price.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
