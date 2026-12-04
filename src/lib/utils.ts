import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, isToday, isYesterday, isTomorrow, parseISO, differenceInDays } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type CurrencyCode = 'INR' | 'USD' | 'AED';

// Live approximation conversion factors
const RATES_TO_INR: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 84.2,
  AED: 22.9,
};

/**
 * Format currency with automatic international conversion (INR, USD, AED)
 */
export function formatCurrency(
  amountInINR: number,
  compact: boolean = false,
  currency: CurrencyCode = 'INR'
): string {
  if (amountInINR === undefined || amountInINR === null || isNaN(amountInINR)) {
    if (currency === 'USD') return '$0';
    if (currency === 'AED') return 'AED 0';
    return '₹0';
  }

  const rate = RATES_TO_INR[currency] || 1;
  const convertedAmount = amountInINR / rate;

  if (currency === 'USD') {
    if (compact) {
      if (Math.abs(convertedAmount) >= 1_000_000) {
        return `$${(convertedAmount / 1_000_000).toFixed(2)}M`;
      }
      if (Math.abs(convertedAmount) >= 1_000) {
        return `$${(convertedAmount / 1_000).toFixed(1)}K`;
      }
      return `$${Math.round(convertedAmount).toLocaleString('en-US')}`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(convertedAmount);
  }

  if (currency === 'AED') {
    if (compact) {
      if (Math.abs(convertedAmount) >= 1_000_000) {
        return `د.إ ${(convertedAmount / 1_000_000).toFixed(2)}M`;
      }
      if (Math.abs(convertedAmount) >= 1_000) {
        return `د.إ ${(convertedAmount / 1_000).toFixed(1)}K`;
      }
      return `د.إ ${Math.round(convertedAmount).toLocaleString('en-AE')}`;
    }
    return `AED ${Math.round(convertedAmount).toLocaleString('en-AE')}`;
  }

  // Default: INR Formatting
  if (compact) {
    if (Math.abs(amountInINR) >= 10000000) {
      const cr = amountInINR / 10000000;
      return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)}Cr`;
    }
    if (Math.abs(amountInINR) >= 100000) {
      const l = amountInINR / 100000;
      return `₹${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)}L`;
    }
    if (Math.abs(amountInINR) >= 1000) {
      const k = amountInINR / 1000;
      return `₹${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
    }
    return `₹${amountInINR.toLocaleString('en-IN')}`;
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountInINR);
}

/**
 * Backward compatibility wrapper for INR
 */
export function formatINR(amount: number, compact: boolean = false, currency: CurrencyCode = 'INR'): string {
  return formatCurrency(amount, compact, currency);
}

/**
 * Extract 1 or 2 letter initials for client monograms
 */
export function getInitials(name: string): string {
  if (!name) return 'EU';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Human-friendly date formatting
 */
export function formatHumanDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const date = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
    if (isToday(date)) return 'Today';
    if (isTomorrow(date)) return 'Tomorrow';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'd MMM yyyy');
  } catch (e) {
    return dateStr;
  }
}

export function formatDateTime(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const date = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
    if (isToday(date)) return `Today, ${format(date, 'h:mm a')}`;
    if (isYesterday(date)) return `Yesterday, ${format(date, 'h:mm a')}`;
    return format(date, 'd MMM, h:mm a');
  } catch (e) {
    return dateStr;
  }
}

/**
 * Calculate days elapsed since a date
 */
export function daysSince(dateStr: string): number {
  if (!dateStr) return 0;
  try {
    const date = parseISO(dateStr);
    return Math.max(0, differenceInDays(new Date(), date));
  } catch (e) {
    return 0;
  }
}

/**
 * Convert numbers into Indian numbering currency words (Lakhs & Crores)
 */
export function numberToIndianWords(num: number): string {
  if (!num || isNaN(num)) return 'Zero Rupees Only';
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n: number): string {
    if (n === 0) return '';
    if (n < 20) return a[n] + ' ';
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '') + ' ';
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred ' + inWords(n % 100);
    if (n < 100000) return inWords(Math.floor(n / 1000)) + 'Thousand ' + inWords(n % 1000);
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + 'Lakh ' + inWords(n % 100000);
    return inWords(Math.floor(n / 10000000)) + 'Crore ' + inWords(n % 10000000);
  }

  const rounded = Math.round(num);
  const result = inWords(rounded).trim().replace(/\s+/g, ' ');
  return result ? `${result} Rupees Only` : 'Zero Rupees Only';
}

/**
 * Extracts strictly up to 10 Indian mobile digits from user input/paste,
 * stripping +91, 91 country prefix, or leading 0 without mistaking +91 itself for digits.
 */
export function extractIndianPhoneDigits(raw: string): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  const hasPlus91 = trimmed.startsWith('+91');
  const withoutPlus91 = hasPlus91 ? trimmed.slice(3) : trimmed;

  let digits = withoutPlus91.replace(/[^0-9]/g, '');
  if (!hasPlus91 && digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  }
  if (digits.length > 10 && digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  return digits.slice(0, 10);
}

/**
 * Formats a phone input to strictly +91 followed by up to 10 digits only
 */
export function formatIndianPhoneInput(raw: string): string {
  const tenDigits = extractIndianPhoneDigits(raw);
  if (!tenDigits) return '';
  return `+91 ${tenDigits}`;
}

/**
 * Validates that a phone number has +91 and strictly 10 digits (rejects <10 or >10 digits)
 */
export function isValidIndianPhone(phone: string): boolean {
  if (!phone) return false;
  const trimmed = String(phone).trim();
  const hasPlus91 = trimmed.startsWith('+91');
  const withoutPlus91 = hasPlus91 ? trimmed.slice(3) : trimmed;

  let digits = withoutPlus91.replace(/[^0-9]/g, '');
  if (!hasPlus91 && digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  }
  if (digits.length > 10 && digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }
  return digits.length === 10;
}

/**
 * Standard EUS Interior carpet area defaults (Sq Ft) by property configuration.
 */
export function getDefaultSqFtForPropertyType(propertyType: string): number {
  const lower = (propertyType || '').toLowerCase().trim();
  const explicitMatch = lower.match(/(\d{3,5})\s*(sq|sq\.?\s*ft|sqft|sqt)/i);
  if (explicitMatch) {
    const parsed = parseInt(explicitMatch[1], 10);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  if (lower.includes('1 bhk') || lower.includes('1bhk') || lower.includes('1 rk')) return 550;
  if (lower.includes('2 bhk') || lower.includes('2bhk') || lower.includes('2bk')) return 750;
  if (lower.includes('3 bhk') || lower.includes('3bhk') || lower.includes('3bk')) return 900;
  if (lower.includes('4 bhk') || lower.includes('4bhk')) return 1400;
  if (lower.includes('penthouse')) return 2800;
  if (lower.includes('villa')) return 2500;
  if (lower.includes('banglow') || lower.includes('bunglow') || lower.includes('bungalow')) return 2200;
  if (lower.includes('office')) return 1200;
  if (lower.includes('retail')) return 800;
  return 750;
}


