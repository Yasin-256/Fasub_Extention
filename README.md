<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="design/icon-dark.svg">
  <img src="design/icon-light.svg" width="96" height="96" alt="آرم FaSub: حرف «ف» در قاب گرد">
</picture>

# FaSub — زیرنویس فارسی

**زیرنویس فارسی زنده روی ویدیو، برای فایرفاکس.**
ترجمه‌ی پیش‌فرض آفلاین و روی دستگاه خودتان انجام می‌شود.

[English](#english) · [نصب](#نصب) · [حریم خصوصی](PRIVACY.md) · [مجوز](LICENSE)

</div>

## FaSub چیست؟

FaSub زیرنویس ویدیو را خط‌به‌خط به فارسی ترجمه می‌کند و درست روی خود ویدیو، راست‌به‌چپ و با فونت Vazirmatn نشان می‌دهد. نیازی به حساب کاربری و کلید API نیست؛ پیش‌فرض ترجمه‌ی آفلاین است و هیچ چیز از دستگاه شما بیرون نمی‌رود.

<!-- جای عکس صفحه: بعد از گرفتن عکس‌ها در docs/screenshots بگذارید و اینجا پیوند بدهید. -->

## ویژگی‌ها

- **یوتیوب:** زیرنویسی را که خود پلیر می‌گیرد (دستی یا خودکار) ترجمه می‌کند. ویدیوی بعدی بدون بارگذاری صفحه، Shorts، تمام‌صفحه، سرعت پخش، جلو و عقب‌زدن و تبلیغ را مدیریت می‌کند. اگر ویدیو خودش زیرنویس فارسی داشته باشد، همان را نشان می‌دهد.
- **سایت‌های دیگر:** روی هر ویدیوی HTML5 که زیرنویس دارد (`TextTrack` یا فایل VTT و SRT) کار می‌کند. هر سایت را خودتان یکی‌یکی فعال می‌کنید.
- **ترجمه‌ی آفلاین:** انگلیسی به فارسی با موتور Bergamot و مدل Mozilla، داخل خود افزونه.
- **ترجمه‌ی آنلاین (اختیاری):** با کلید API خودتان (Gemini یا Microsoft Translator) برای کیفیت بهتر و زبان‌های دیگر. اگر سرویس کند باشد، خطا بدهد یا سهمیه‌اش تمام شود، افزونه همان لحظه به ترجمه‌ی آفلاین برمی‌گردد و بعد از رفع مشکل خودکار به آنلاین برمی‌گردد.
- **رابط ساده:** کلید روشن/خاموش، یک نشانگر وضعیت که مثل خود زیرنویس نمایش داده می‌شود، و جای کلید API. راست‌به‌چپ، حالت روشن و تیره، برچسب و فوکوس صفحه‌کلید و کنتراست رنگ‌ها با تست خودکار بررسی شده‌اند.

## نصب

شرط: Firefox دسکتاپ نسخه‌ی ۱۴۲ یا بالاتر.

- **از Releases:** آخرین فایل `.xpi` امضاشده را از بخش [Releases](../../releases) همین مخزن بگیرید و در فایرفاکس باز کنید.
<!-- بعد از انتشار در Firefox Add-ons (AMO)، یک بولت با پیوند افزونه اینجا اضافه کنید. -->
- **از سورس:** مراحل در [راهنمای توسعه](docs/DEVELOPMENT.md) و [`SOURCE-BUILD.md`](SOURCE-BUILD.md) است.

## طرز استفاده

۱. یک ویدیوی یوتیوب با زیرنویس انگلیسی باز کنید. چند ثانیه بعد زیرنویس فارسی روی ویدیو می‌آید و افزونه خودش زیرنویس پلیر را روشن می‌کند.
۲. روی آیکن افزونه بزنید تا وضعیت را ببینید یا آن را خاموش کنید.
۳. **سایت دیگر:** در popup روی «فعال‌سازی برای این سایت» بزنید. فایرفاکس فقط برای همان سایت اجازه می‌پرسد. اگر پخش‌کننده در iframe از دامنه‌ی دیگری است، popup همان دامنه را هم به‌صورت دکمه نشان می‌دهد.
۴. **ترجمه‌ی آنلاین:** در popup بخش «ترجمه‌ی آنلاین» کلید API خودتان را بگذارید. بدون کلید، همه‌چیز آفلاین می‌ماند.

## محدودیت‌ها

- فقط زیرنویسی را ترجمه می‌کند که ویدیو یا سایت می‌دهد. **از صدا زیرنویس نمی‌سازد**، پس پخش زنده‌ی بدون زیرنویس چیزی برای ترجمه ندارد.
- ترجمه‌ی آفلاین فقط از **انگلیسی** است. زبان‌های دیگر به ترجمه‌ی آنلاین نیاز دارند.
- کیفیت ترجمه‌ی آفلاین متوسط است. جمله‌های ساده خوب‌اند و متن فنی گاهی خراب می‌شود.
- در یوتیوب به ساختار داخلی پلیر وابسته است و ممکن است با تغییر یوتیوب خراب شود.
- سایت‌های دیگر: ویدیوی داخل Shadow DOM، تمام‌صفحه‌ی خود عنصر `<video>`، و فایل زیرنویس cross-origin بدون CORS پشتیبانی نمی‌شود. پخش‌کننده‌هایی که زیرنویس را خودشان رسم می‌کنند ممکن است زیرنویس اصلی را کنار فارسی نشان دهند.
- تا اینجا فقط روی Firefox دسکتاپ (Ubuntu) آزمایش شده است.

## حریم خصوصی

بدون حساب، بدون تحلیل و بدون ردیابی. فقط اگر خودتان کلید API بگذارید، **متن زیرنویس** (نه صدا و نه نشانی صفحه) به سرویسی که انتخاب کرده‌اید فرستاده می‌شود. کلیدها فقط روی دستگاه شما ذخیره می‌شوند. جزئیات: [`PRIVACY.md`](PRIVACY.md).

## ساخت و تست

```bash
npm ci
npm run fetch-models     # مدل en→fa، با بررسی SHA-256
npm test                 # تست‌های واحد، دسترس‌پذیری و کنتراست
npm run build            # نسخه‌ی توسعه (dist/)
npm run build:public     # نسخه‌ی عمومی AMO (dist-public/)
```
نسخه‌ی توسعه یک ارائه‌دهنده‌ی اختیاری و غیررسمی (Google Translate رایگان) هم دارد که در نسخه‌ی عمومی نیست. تست دستی، نصب موقت و امضا: [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md). انتشار: [`docs/publishing/PUBLISHING.md`](docs/publishing/PUBLISHING.md). طراحی رابط: [`docs/design.md`](docs/design.md).

## مشارکت

مشکل یا پیشنهاد را در [Issues](../../issues) بنویسید. برای گزارش خطا بنویسید: نسخه‌ی فایرفاکس، سیستم‌عامل، آدرس ویدیو یا سایت، و متن وضعیت popup. اگر خواستید کد بدهید، پیش از تغییر `npm test` را اجرا کنید؛ تست و lint باید سبز باشند.

## مجوز و سپاس

کد FaSub با [Mozilla Public License 2.0](LICENSE) منتشر شده است. اجزای ثالث و مجوزشان در [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) آمده است:

- موتور ترجمه‌ی [Bergamot](https://github.com/browsermt/bergamot-translator) و مدل‌های [Mozilla Translations](https://github.com/mozilla/firefox-translations-models)
- فونت [Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL OFL 1.1)

---

<a id="english"></a>

## English

**FaSub shows live Persian (Farsi) subtitles over videos in Firefox.** It translates the video's existing captions line by line and draws them right-to-left on the video. By default the translation is **offline and runs on your device**: no account, no API key, nothing leaves your computer.

**Features**

- **YouTube:** reads the captions the player already loads (manual or automatic). Handles Shorts, in-page navigation, fullscreen, playback speed, seeking and ads. If the video has its own Persian captions, it shows those.
- **Other sites:** any HTML5 video with subtitles (`TextTrack`, VTT or SRT). You enable each site yourself, one at a time.
- **Offline translation:** English → Persian with the Bergamot engine and Mozilla's model, bundled in the add-on.
- **Optional online translation:** with your own Gemini or Microsoft Translator API key, for better quality and other source languages. If the service is slow, fails or runs out of quota, FaSub switches to offline translation at once and returns to online later.
- **Simple interface:** on/off switch, a status bar styled like the subtitle itself, and the API-key section. Right-to-left, light and dark themes; labels, keyboard focus and colour contrast are covered by automated tests.

**Install** (Firefox desktop 142 or newer): download the signed `.xpi` from [Releases](../../releases), or build from source (`SOURCE-BUILD.md`, `docs/DEVELOPMENT.md`).

**Limits:** it translates captions that exist; it does **not** generate subtitles from audio. Offline translation is English-only; other languages need an online key. Offline quality is moderate. YouTube support depends on the player's internals and may break when YouTube changes. Tested so far on Firefox desktop (Ubuntu) only.

**Privacy:** no accounts, analytics or tracking. Only if you add an API key, the subtitle **text** (not audio, not page URLs) is sent to the service you chose. Keys stay on your device. See [`PRIVACY.md`](PRIVACY.md).

**Build and test:** `npm ci && npm run fetch-models && npm test && npm run build:public`.

**License:** [MPL-2.0](LICENSE). Third-party components: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
