export function canAccess(user, module, mode = 'read') {
  if (!user?.id || !['read', 'write'].includes(mode)) return false;
  return user.role === 'Administrator' ||
    user.permissions?.includes(module + ':write') === true ||
    (mode === 'read' && user.permissions?.includes(module + ':read') === true);
}

export function canManageRole(user, role) {
  if (!role || !canAccess(user, 'users', 'write')) return false;
  if (user.role === 'Administrator') return true;
  return role.name !== 'Administrator' && role.permissions.every(
    ({ permission }) => user.permissions.includes(permission.name)
  );
}
