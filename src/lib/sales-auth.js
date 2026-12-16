import { requireAccess } from '@/lib/authorization';

export function requireSalesAccess(mode = 'read') {
  return requireAccess('sales', mode);
}
