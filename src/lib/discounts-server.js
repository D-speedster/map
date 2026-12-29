export const withCustomer = { customer: { select: { name: true, projectCode: true } } };

export function auditDiscount(tx, user, action, discount, metadata = {}) {
  return tx.auditLog.create({
    data: {
      action: 'discount_' + action, entityType: 'DiscountCode', entityId: discount.id, adminUserId: user.id,
      metadata: { code: discount.code, ...metadata },
    },
  });
}
