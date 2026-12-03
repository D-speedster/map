const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const readline = require('readline');

const prisma = new PrismaClient();

function question(rl, prompt) {
  return new Promise((resolve) => rl.question(prompt, resolve));
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log('=== ایجاد حساب مدیر اول ===');

  const username = process.env.ADMIN_USERNAME || await question(rl, 'نام کاربری: ');
  const email = process.env.ADMIN_EMAIL || await question(rl, 'ایمیل: ');
  const fullName = process.env.ADMIN_FULLNAME || await question(rl, 'نام کامل: ');
  const password = process.env.ADMIN_PASSWORD || await question(rl, 'رمز عبور: ');

  rl.close();

  if (!username || !email || !fullName || !password) {
    console.error('تمام فیلدها الزامی است');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('رمز عبور باید حداقل ۸ کاراکتر باشد');
    process.exit(1);
  }

  let role = await prisma.role.findUnique({ where: { name: 'Administrator' } });
  if (!role) {
    role = await prisma.role.create({
      data: { name: 'Administrator', description: 'Full access to all modules' },
    });
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const admin = await prisma.adminUser.create({
    data: {
      username,
      email,
      fullName,
      password: hashedPassword,
      roleId: role.id,
      isActive: true,
    },
  });

  console.log(`\nحساب مدیر با موفقیت ایجاد شد: ${admin.username} (${admin.email})`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  prisma.$disconnect();
  process.exit(1);
});
