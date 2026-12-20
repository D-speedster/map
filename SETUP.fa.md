# راه‌اندازی محلی پنل Map.ir

این راهنما برای نصب تازه روی ویندوز با Git Bash است. بسته شامل سورس، فایل قفل وابستگی‌ها و مهاجرت‌های Prisma است. داده‌های مشتریان، حساب‌های قبلی و کلیدهای سیستم مبدأ همراه بسته نیستند.

## ۱. پیش‌نیازها

Node.js نسخهٔ ۲۲ همراه npm، PostgreSQL نسخهٔ ۱۷ همراه ابزارهای خط فرمان و Git Bash را نصب کنید. سرویس PostgreSQL باید روشن باشد. بعد از استخراج ZIP، در پوشه‌ای که `package.json` دارد Git Bash را باز کنید.

```bash
node -v
npm -v
export PATH="/c/Program Files/PostgreSQL/17/bin:$PATH"
psql --version
```

اگر PostgreSQL در مسیر دیگری نصب شده، مسیر بالا را تغییر دهید.

## ۲. ساخت دیتابیس خالی

فقط برای نصب تازه اجرا کنید. در دستور اول برای نقش جدید `map_admin` رمز تعیین کنید. اگر رمز کاربر `postgres` خواسته شد، رمز زمان نصب PostgreSQL را وارد کنید.

```bash
createuser -h localhost -U postgres -P map_admin
createdb -h localhost -U postgres -O map_admin map_admin
```

## ۳. تنظیم محیط

دستور زیر از روی نمونه یک فایل `.env` با کلید تصادفی می‌سازد. اگر فایل از قبل وجود داشته باشد آن را بازنویسی نمی‌کند.

```bash
node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('GENERATE_LOCAL_SECRET',require('node:crypto').randomBytes(32).toString('hex')),{flag:'wx'})"
notepad .env
```

در `DATABASE_URL` عبارت `CHANGE_DB_PASSWORD` را با رمز نقش `map_admin` جایگزین و فایل را ذخیره کنید. کاراکترهای خاص رمز را برای URL کدگذاری کنید، مثلاً به‌جای `@` بنویسید `%40`. اگر پورت دیتابیس متفاوت است عدد ۵۴۳۲ را اصلاح کنید. توکن بررسی خودکار سرویس‌ها اختیاری است.

## ۴. نصب و اجرا

```bash
npm ci
npm run db:deploy
npm run db:seed
npm run create-admin
npm run dev
```

دستور deploy مهاجرت‌ها را به ترتیب اعمال می‌کند و Prisma Client را می‌سازد. seed نقش مدیر و مجوزها را ثبت می‌کند. در create-admin نام کاربری، ایمیل، نام کامل و رمز جدید را وارد کنید. رمز در ترمینال قابل مشاهده است. بعد از ساخت حساب به [صفحهٔ ورود](http://localhost:3000/login) بروید.

برای اجرای دفعات بعد فقط `npm run dev` لازم است. اگر پورت برنامه را تغییر دادید، `NEXTAUTH_URL` را هم هماهنگ کنید.

## ۵. بررسی نصب

```bash
npx prisma migrate status
npm test
```

برای انتقال اطلاعات واقعی به یک دیتابیس تازه، جداگانه از بخش ورود اطلاعات Map.ir استفاده کنید. فایل تمدیدهای آینده را هم انتخاب کنید. اگر به کل سوابق و حساب‌های قبلی نیاز دارید، پیش از نصب تازه برای انتقال جداگانهٔ نسخهٔ پشتیبان PostgreSQL برنامه‌ریزی کنید.
