export function normalizeAccountType(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() || null : null;
}

export function accountTypeLabel(type) {
  if (!type) return 'نامشخص';
  if (type === 'legal') return 'حقوقی';
  if (type === 'natural' || type === 'individual') return 'حقیقی (' + type + ')';
  return type;
}
