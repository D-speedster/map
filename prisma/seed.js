const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Create Administrator role
  const adminRole = await prisma.role.upsert({
    where: { name: 'Administrator' },
    update: {},
    create: {
      name: 'Administrator',
      description: 'Full access to all modules',
    },
  });

  // Create initial permissions
  const permissions = [
    { name: 'users:read', description: 'View users', module: 'users' },
    { name: 'users:write', description: 'Create/edit users', module: 'users' },
    { name: 'users:delete', description: 'Delete users', module: 'users' },
    { name: 'sales:write', description: 'Manage sales', module: 'sales' },
    { name: 'sales:read', description: 'View sales', module: 'sales' },
    { name: 'support:read', description: 'View support tickets', module: 'support' },
    { name: 'support:write', description: 'Manage support tickets', module: 'support' },
    { name: 'tax:read', description: 'View tax invoices', module: 'tax' },
    { name: 'tax:write', description: 'Manage tax invoices', module: 'tax' },
  ];

  for (const perm of permissions) {
    const permission = await prisma.permission.upsert({
      where: { name: perm.name },
      update: {},
      create: perm,
    });
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: permission.id },
    });
  }

  console.log('Seed completed: Administrator role and permissions created.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
