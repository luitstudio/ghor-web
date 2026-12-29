/** +919876543210 -> "+91 98765 43210" (how Indian numbers are written); anything else as-is. */
export function formatPhone(phone: string) {
  return phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
}
