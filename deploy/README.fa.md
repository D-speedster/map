# استقرار پنل توسعه در کنار Laravel

این بسته برای یک میزبان لینوکسی دارای systemd و Nginx، با Node.js 22، npm، PostgreSQL و ابزارهای openssl و curl آماده شده است. پنل Next.js در یک فرایند مستقل روی 127.0.0.1:3100 اجرا می‌شود. در این راهنما panel-dev.example.invalid را با زیردامنهٔ اختصاصی پنل جایگزین کنید. ریشهٔ دامنه، مسیرهای API، فایل محیط و دیتابیس Laravel تغییر نمی‌کنند.

## مرز استقرار و ورود داده

برای نصب پنل نیازی به ارسال CSV یا کپی بانک اطلاعاتی مپ نیست. پس از نصب، اتصال خواندنی Laravel را با یک کاربر مجاز برای دریافت کاربران، پروژه‌ها و پلن‌ها بررسی کنید. این اتصال به‌صورت خودکار تاریخچهٔ اشتراک‌ها را در بانک پنل وارد نمی‌کند.

برای ورود محلی از پنل، فایل‌های مشتریان، پلن‌ها و اشتراک‌ها الزامی هستند. هر فایل حداکثر ۵۰ مِبی‌بایت است. برای خروجی بزرگ‌تر، قبل از انتقال داده به روش ورود دسته‌ای سمت سرور و آزمون آن نیاز است. افزایش سقف Nginx به‌تنهایی کافی نیست. فایل‌ها را جداگانه و بدون کنترل تطبیق وارد نکنید.

پیش از ورود، تعداد ردیف‌ها را با خروجی کنترل همان نوبت مقایسه کنید. شناسه‌های پلن در اشتراک‌های فعال را با فهرست پلن‌های قابل عرضه تطبیق دهید. در صورت نبود تطبیق، اشتراک جدید ممکن است بدون ارتباط با پلن ذخیره شود. تاریخ‌های پایان پیش از شروع را نیز در مبدأ بررسی کنید.

## نصب نخست

ابتدا مسیر Node را با دستور زیر بررسی کنید. اگر با /usr/bin/node تفاوت دارد، هر دو مسیر Node را در فایل سرویس اصلاح کنید. Node باید برای کاربر سرویس در دسترس باشد.

```bash
node -v
command -v node
npm -v
psql --version
ss -ltn | grep ':3100 ' || true
```

کاربر لینوکس و دیتابیس اختصاصی را یک بار بسازید. دستورات PostgreSQL برای نصب محلی هستند. اگر دیتابیس روی میزبان دیگری است، ایجاد نقش و دیتابیس را روی همان میزبان انجام دهید. از دیتابیس Laravel، حساب postgres و اطلاعات اتصال محصول برای اجرای پنل استفاده نکنید.

```bash
sudo useradd --system --user-group --create-home --home-dir /srv/map-admin-dev --shell /bin/bash mapadmin
sudo -u postgres createuser --pwprompt map_admin_dev
sudo -u postgres createdb -O map_admin_dev map_admin_dev
sudo install -d -o mapadmin -g mapadmin -m 750 /srv/map-admin-dev/releases
```

فایل map-admin-develop.tar.gz را در پوشهٔ جاری قرار دهید. با هر انتشار از یک پوشهٔ تازه استفاده کنید. دستورها را در یک نشست Bash اجرا کنید و در صورت هرگونه خطا ادامه ندهید.

```bash
set -e
base=/srv/map-admin-dev
release="$base/releases/$(date -u +%Y%m%d%H%M%S)"
sudo install -d -o mapadmin -g mapadmin -m 750 "$release"
sudo -u mapadmin tar -xzf - -C "$release" < map-admin-develop.tar.gz
```

فقط برای نصب اول، فایل محیط مشترک را بسازید. رمز دیتابیس را با URL encoding در DATABASE_URL قرار دهید. NEXTAUTH_URL باید آدرس HTTPS واقعی زیردامنهٔ پنل باشد. خروجی openssl را برای NEXTAUTH_SECRET بگذارید و در انتشارهای بعدی ثابت نگه دارید. تغییرش نشست‌ها و خواندن توکن ذخیره‌شدهٔ پایش را تحت تأثیر قرار می‌دهد.

```bash
sudo install -m 600 -o mapadmin -g mapadmin "$release/deploy/develop.env.example" "$base/.env"
openssl rand -hex 32
sudo -u mapadmin nano "$base/.env"
```

MAP_IR_BASE_URL مخصوص تست و پایش سرویس‌های نقشه است و تا تأیید آدرس مجاز می‌تواند خالی بماند. اطلاعات محلی مشتری و پروژه از PostgreSQL پنل و ورود CSV می‌آید. راهنمای خروجی در scripts/README-export-fa.txt قرار دارد.

## اتصال خواندنی به Laravel

تیم بک‌اند چهار مقدار زیر را در فایل محیط خصوصی سرور پنل تنظیم کند. مقادیر را با Git یا همراه بستهٔ تحویل نفرستید. اتصال از سرور Next.js برقرار می‌شود و مرورگر فقط خروجی محدودشدهٔ پنل را می‌گیرد.

| نام تنظیم | مقدار مورد نیاز |
|---|---|
| APP_REGISTRATION_URL | ترکیب Host و PRE_APP_REGISTRATION کالکشن همراه با https و پیشوند واقعی سرویس، بدون users یا apps یا plans |
| APP_REGISTRATION_API_KEY | مقدار API_KEY برای هدر x-api-key |
| APP_REGISTRATION_TOKEN | مقدار ACCESS_TOKEN برای هدر token بدون افزودن خودکار Bearer |
| APP_REGISTRATION_ADMIN_ID | شناسهٔ Admin User ID مورد تأیید بک‌اند برای هدر x-user-id در درخواست پروژه‌ها |

برای خواندن پروژه‌ها هدر x-scopes با مقدار admin مطابق کالکشن ارسال می‌شود. درگاه باید این مقادیر را برای حساب سرویس تأیید کند. توکن پایش و کلید پروژه جایگزین توکن حساب سرویس نیستند. پس از تغییر تنظیمات، سرویس map-admin-dev را restart کنید. دریافت خودکار توکن جدید پیاده‌سازی نشده است.

برای آزمون از فایل deploy/AppRegistration.readonly.postman_collection.json استفاده کنید. در Postman دو مقدار USER_ID و CLIENT_ID را از خروجی مرحلهٔ قبل بگذارید. این دو مقدار داخل پنل با انتخاب ردیف تعیین می‌شوند.

۱. با کاربری دارای مجوز خواندن فروش وارد /admin/sales/mapir شوید. فهرست کاربران از GET /users با پارامترهای $top و $skip دریافت می‌شود. فیلترهای ثابت نمونهٔ اصلی حذف شده‌اند. جست‌وجو در صفحهٔ فعلی است.

۲. پروژه‌های یک کاربر را باز کنید. GET /apps با فیلتر user_id اجرا می‌شود. تطبیق مالک را در نتیجه بررسی کنید.

۳. پلن‌های یک پروژه را باز کنید. GET /plans با client_id اجرا می‌شود. این فهرست، پلن‌های برگشتی برای پروژه است و به معنای پلن فعال نیست.

هیچ مسیر نوشتن، انتقال خودکار به CRM یا تغییر اطلاعات مپ در این اتصال وجود ندارد. اگر تنظیمات خالی باشند، فقط نمای آنلاین پیام عدم اتصال دارد. سلامت داخلی پنل دسترسی به لاراول را آزمایش نمی‌کند.

کالکشن برای سه فهرست نمونه پاسخ ندارد. قبل از پذیرش نهایی، کلید id، نام فیلدها، ساختار صفحه‌بندی و واحد cost_per_month را با پاسخ واقعی کنترل کنید. تبدیل پاسخ در src/lib/app-registration.js است. در صورت تفاوت قرارداد، برای هر مسیر یک پاسخ موفق بدون دادهٔ شخصی و کلیدها به تیم پنل تحویل دهید.

## ساخت هر انتشار

پیش از ارتقا از دیتابیس اختصاصی پنل نسخهٔ پشتیبان بگیرید. ابتدا npm ci وابستگی‌ها و کلاینت Prisma را برای همان لینوکس نصب می‌کند. دستور استقرار به ترتیب مقصد دیتابیس، تست‌ها و Build را بررسی می‌کند و سپس مهاجرت‌ها و نقش‌ها را اعمال می‌کند. آن را با محیط مستقل پنل اجرا کنید. هیچ متغیری از سرویس Laravel به این نشست منتقل نکنید.

```bash
sudo -u mapadmin ln -s "$base/.env" "$release/.env"
sudo -Hu mapadmin bash -c 'cd "$1" && npm ci --include=dev && npm run deploy:develop' _ "$release"
```

فقط یک بار مدیر اولیه را بسازید. رمز با ورودی مخفی خوانده می‌شود و در فایل محیط ذخیره نمی‌شود.

```bash
sudo -Hu mapadmin bash -c 'cd "$1" && read -rsp "Admin password: " ADMIN_PASSWORD && echo && export ADMIN_PASSWORD && npm run create-admin' _ "$release"
```

## اجرای سرویس

قبل از جایگزینی مسیر، مقصد قبلی را ثبت کنید. اگر سرویس از قبل فعال است، پس از تغییر مسیر آن را restart کنید.

```bash
readlink -f "$base/current" || true
sudo ln -sfn "$release" "$base/current"
sudo install -m 644 "$release/deploy/map-admin-dev.service" /etc/systemd/system/map-admin-dev.service
sudo systemctl daemon-reload
sudo systemctl enable map-admin-dev
sudo systemctl restart map-admin-dev
sudo systemctl status map-admin-dev --no-pager
curl --retry 8 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:3100/api/health
```

پاسخ سلامت باید ready برابر true داشته باشد. برای عیب‌یابی از sudo journalctl -u map-admin-dev -n 80 --no-pager استفاده کنید.

## Nginx و TLS

DNS و گواهی زیردامنه را جداگانه آماده کنید. فایل نمونه برای سروری است که conf.d را بارگذاری می‌کند. دامنه و هر دو مسیر گواهی را پیش از تست تغییر دهید. کانفیگ فعلی Laravel را جایگزین نکنید. دسترسی محیط توسعه را به شبکهٔ تیم محدود کنید.

```bash
sudo install -m 644 "$release/deploy/nginx.conf.example" /etc/nginx/conf.d/map-admin-dev.conf
sudoedit /etc/nginx/conf.d/map-admin-dev.conf
sudo nginx -t && sudo systemctl reload nginx
curl -fsS -o /dev/null https://panel-dev.example.invalid/login
```

ورود مدیر، صفحهٔ مشتریان و فهرست پروژه‌ها را بررسی کنید. در نصب خالی تا زمان ورود اطلاعات، فهرست پروژه‌ها خالی است. مسیر سلامت عمداً فقط روی پورت داخلی قابل استفاده است.

## به‌روزرسانی و بازگشت

برای به‌روزرسانی مرحلهٔ استخراج در پوشهٔ تازه، ساخت و اجرای سرویس را تکرار کنید. دیتابیس، فایل محیط و مدیر را مجدداً نسازید. در صورت شکست Build مسیر current را تغییر ندهید. برای بازگشت برنامه، اگر ساختار دیتابیس با نسخهٔ قبل سازگار است، current را به مسیر انتشار قبلی برگردانید و فقط map-admin-dev را restart کنید. بازگشت کد مهاجرت‌های دیتابیس را معکوس نمی‌کند.
