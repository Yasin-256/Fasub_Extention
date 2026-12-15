# FaSub

**English:** Live Persian subtitles for YouTube and other HTML5 videos (Firefox). It translates the video's existing captions into Persian offline on your device (Mozilla's Bergamot engine); optionally, with your own Gemini or Microsoft Translator key, online. No accounts, no analytics. Licensed MPL-2.0. See `PRIVACY.md`, `THIRD_PARTY_NOTICES.md`, and `SOURCE-BUILD.md` (build instructions for reviewers).

- `npm run build` builds the developer version (includes an opt-in, unofficial Google Translate provider).
- `npm run build:public` builds the version published on addons.mozilla.org (without it).
- Publishing steps: `docs/publishing/PUBLISHING.md`.

---

# FaSub — مرحله‌ی ۲ (ترجمه‌ی آنلاین + جابه‌جایی خودکار)

نسخه‌ی 0.6.0: آیکن نوار ابزار (روشن و تیره) و نمایش همه‌ی بخش‌ها هنگام بازشدن popup. نسخه‌ی 0.5.0: رابط و متن‌های بازطراحی‌شده (راست‌به‌چپ، Vazirmatn، حالت روشن و تیره، دسترس‌پذیر). طرح و دلیل انتخاب‌ها: `docs/design.md`. تولید زیرنویس از صدا به درخواست شما حذف شد، پس پخش زنده‌ی بدون زیرنویس پیام «زیرنویس ندارد» می‌دهد.

## ساخت
نیاز: Node.js 22 یا جدیدتر. اگر آیکن را عوض کردید: `npm run icons`.

```bash
npm ci
npm run fetch-models   # مدل en→fa از مخزن GitHub خود Mozilla با بررسی SHA-256
# اگر دانلود خطا داد: سه فایلی را که چاپ می‌شود با مرورگر بگیرید و بعد:
# npm run fetch-models -- ~/Downloads
npm test
npm run build && npm run lint:ext
npx web-ext build --source-dir dist --overwrite-dest
```

## نصب موقت (برای تست)
۱. `about:debugging#/runtime/this-firefox` → Load Temporary Add-on
۲. فایل zip داخل `web-ext-artifacts/` را انتخاب کنید (در Snap انتخاب خود zip مطمئن‌تر از manifest.json است).
۳. تب‌های یوتیوب را دوباره بارگذاری کنید.

## نصب دائمی (امضا، بدون انتشار عمومی)
۱. در addons.mozilla.org حساب بسازید و از «Manage API Keys» کلید بگیرید.
۲. سورس را برای بازبینی Mozilla بسته‌بندی و امضا کنید:

```bash
zip -r /tmp/fasub-src.zip . -x "node_modules/*" "dist/*" "models/*" "web-ext-artifacts/*"
export WEB_EXT_API_KEY=...  WEB_EXT_API_SECRET=...
npx web-ext sign --source-dir dist --channel unlisted --upload-source-code /tmp/fasub-src.zip
```
۳. فایل `.xpi` امضاشده را از `web-ext-artifacts/` در فایرفاکس باز کنید.
کلید AMO را در فایل یا گیت نگذارید.

## حذف
`about:addons` → FaSub → Remove

## تست دستی روی سیستم شما
- ویدیوی انگلیسی با زیرنویس دستی، و یکی با زیرنویس خودکار
- ویدیوی دارای زیرنویس فارسی
- توقف، جلو و عقب، سرعت ۲ برابر، تمام‌صفحه
- رفتن به ویدیوی بعد بدون بارگذاری صفحه، Shorts، تبلیغ، پخش زنده
- زمان ظاهرشدن اولین خط را اندازه بگیرید (هدف زیر ۲ ثانیه)
خطاها: `about:debugging` → Inspect (پس‌زمینه) و Console خود صفحه.

## ترجمه‌ی آنلاین (اختیاری)
۱. کلید Gemini را از Google AI Studio بگیرید (aistudio.google.com/apikey)، یا کلید و منطقه‌ی یک منبع Translator در Azure.
۲. روی آیکن افزونه → «ترجمه‌ی آنلاین» کلید را بنویسید و «ذخیره» بزنید. فایرفاکس اجازه‌ی دسترسی به آن سرویس و ارسال محتوای وب‌سایت را می‌پرسد؛ بدون تأیید کلید ذخیره نمی‌شود.
۳. نام مدل پیش‌فرض `gemini-3.5-flash-lite` است و قابل تغییر.
- ترتیب: Gemini، بعد Microsoft، بعد آفلاین. خطا، کندی (۳ ثانیه برای خط نزدیک به پخش، ۱۰ ثانیه برای پیش‌ترجمه)، یا تمام‌شدن سهمیه فوراً آفلاین می‌شود و بعد از مدتی خودکار به آنلاین برمی‌گردد.
- سهمیه‌ی رایگان Gemini کم است (در یک گزارش برای مدل‌های Flash حدود ۵ درخواست در دقیقه و ۲۰ در روز دیده شد). سهمیه‌ی مدل خودتان را در صفحه‌ی rate-limit در AI Studio ببینید.
- **Google Translate رایگان (بدون کلید):** در popup روشن می‌شود و پیش‌فرض خاموش است. این سرویس غیررسمی است و در شرایط API گوگل نیست؛ ممکن است هر زمان قطع یا محدود شود (از سپتامبر ۲۰۲۶ گزارش‌هایی از خطای 429 برای این endpoint هست). با خطا خودکار آفلاین می‌شود و با فاصله‌ی زیاد دوباره امتحان می‌کند. اولویتش بعد از Gemini و Microsoft است.
- با ترجمه‌ی آنلاین (کلید یا Google رایگان)، زیرنویس زبان‌های غیرانگلیسی هم مستقیم به فارسی ترجمه می‌شود. بدون کلید فقط انگلیسی.

## تست دستی مرحله‌ی ۲
- بدون کلید: همه‌چیز مثل مرحله‌ی ۱ باشد.
- با کلید Gemini: وضعیت «ترجمه‌ی آنلاین (Gemini)» شود و ظاهر زیرنویس همان باشد.
- Google رایگان (بدون هیچ کلید): روشن کنید و ببینید وضعیت «ترجمه‌ی آنلاین (Google…)» می‌شود یا آفلاین می‌ماند. اگر آفلاین ماند، خطای popup یا Console پس‌زمینه را بفرستید.
- کلید را عمداً غلط بزنید: باید آفلاین بماند و وضعیت «کلید یا تنظیمات نامعتبر» را نشان دهد.
- اینترنت را قطع کنید و ویدیو را ادامه دهید: زیرنویس نباید جا بیفتد.
- ویدیوی آلمانی (یا غیرانگلیسی) بدون زیرنویس انگلیسی، با کلید و بدون کلید.

## سایت‌های دیگر (مرحله‌ی ۴)
۱. در صفحه‌ای که ویدیو دارد روی آیکن افزونه بزنید → «فعال‌سازی برای این سایت». فایرفاکس فقط برای همان سایت اجازه می‌پرسد.
۲. اگر پخش‌کننده در iframe از دامنه‌ی دیگر است، popup همان دامنه را هم به‌صورت دکمه نشان می‌دهد؛ جداگانه فعالش کنید.
۳. افزونه زیرنویس خود سایت را می‌خواند: اول `TextTrack`، بعد فایل `<track src>` (VTT یا SRT). انتخاب: فارسی، بعد دستی انگلیسی، بعد دستی زبان دیگر، بعد خودکار.
۴. غیرفعال‌سازی: همان دکمه، یا `about:addons` → FaSub → Permissions.
- صفحه‌ی تست: `docs/site-test` (راهنما داخل `index.html` است).

## محدودیت‌ها
- ویدیوهای داخل Shadow DOM، و تمام‌صفحه‌ی خود عنصر `<video>` (به‌جای صفحه) پشتیبانی نمی‌شوند.
- پخش‌کننده‌هایی که زیرنویس را خودشان با DOM رسم می‌کنند (مثل video.js) ممکن است زیرنویس اصلی را کنار فارسی نشان دهند.
- فایل زیرنویس cross-origin بدون CORS قابل خواندن نیست؛ وضعیت همین را می‌گوید.
- زیرنویس‌هایی که پخش‌کننده با رمز یا درخواست‌های ویژه می‌گیرد (مثل یوتیوب) فقط برای یوتیوب پیاده شده است.
- افزونه برای گرفتن متن، زیرنویس پلیر را روشن می‌کند و بعد از خاموش‌کردن افزونه روشن می‌ماند.

## مجوزها و مجوز نشر
مدل‌ها و موتور Bergamot: MPL-2.0 · فونت Vazirmatn: OFL
