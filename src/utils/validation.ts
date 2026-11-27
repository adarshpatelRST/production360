export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^0-9]/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function isValidGstin(gst: string): boolean {
  const normalized = gst.trim().toUpperCase();
  return /^[0-9]{2}[A-Z0-9]{13}$/.test(normalized);
}
