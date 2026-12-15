# سیاست حریم خصوصی / Privacy policy — FaSub

## فارسی

**خلاصه:** FaSub بدون هیچ حساب، تحلیل (analytics) یا ردیابی کار می‌کند. توسعه‌دهنده هیچ داده‌ای از شما دریافت نمی‌کند.

**پردازش روی دستگاه شما.** افزونه زیرنویس ویدیو را می‌خواند (در یوتیوب از پاسخ خود پلیر، و در سایت‌های دیگر از زیرنویس خود سایت، فقط برای سایت‌هایی که شما فعال کرده‌اید) و به فارسی ترجمه می‌کند. ترجمه‌ی پیش‌فرض آفلاین است و روی همین دستگاه انجام می‌شود؛ در این حالت چیزی از دستگاه خارج نمی‌شود.

**ترجمه‌ی آنلاین (اختیاری و پیش‌فرض خاموش).** فقط اگر خودتان کلید API بگذارید، متن زیرنویس به سرویسی که انتخاب کرده‌اید فرستاده می‌شود: Google (Gemini API) یا Microsoft (Translator). آنچه فرستاده می‌شود: خط‌های زیرنویسی که باید ترجمه شوند، حداکثر سه جمله‌ی قبلی برای زمینه (فقط در Gemini)، و کد زبان مبدأ. ارسال نمی‌شود: صدا، نشانی ویدیو یا صفحه، تاریخچه‌ی مرور، یا اطلاعات هویتی. کلید شما به‌عنوان احراز هویت همراه همان درخواست به همان سرویس می‌رود. سرویس‌ها ممکن است نشانی IP شما را ببینند. نحوه‌ی استفاده‌ی آن‌ها از متن در شرایط خودشان آمده است. برای نمونه، لایه‌ی رایگان Gemini ممکن است از متن برای بهبود محصولات گوگل استفاده کند. پیش از فعال‌کردن، شرایط سرویس انتخابی را بخوانید.

**آنچه روی دستگاه شما ذخیره می‌شود** (فقط در `storage.local` فایرفاکس، بدون همگام‌سازی): روشن/خاموش بودن، کلیدهای API و تنظیمات ترجمه‌ی آنلاین، و فهرست سایت‌هایی که فعال کرده‌اید. با «حذف کلید» یا حذف افزونه پاک می‌شوند.

**مجوزها.** دسترسی به سایت‌های دیگر و به سرویس‌های ترجمه فقط با اجازه‌ی صریح شما و برای همان سایت یا سرویس خواسته می‌شود. فایرفاکس هنگام درخواست، «ارسال محتوای وب‌سایت» را هم اعلام می‌کند.

**تماس:** از بخش Issues همین مخزن GitHub.

## English

**Summary:** FaSub has no accounts, analytics or tracking. The developer receives no data from you.

**On-device processing.** The add-on reads a video's subtitles (on YouTube from the player's own response; on other sites from the site's own subtitle data, only for sites you enable) and translates them into Persian. The default translation is offline and runs on your device; nothing leaves it in that mode.

**Online translation (optional, off by default).** Only if you add your own API key, subtitle text is sent to the service you chose: Google (Gemini API) or Microsoft (Translator). Sent: the subtitle lines to translate, up to three preceding sentences as context (Gemini only) and the source-language code. Not sent: audio, video or page URLs, browsing history, or identifying information. Your key travels with that request to that service as authentication. The services may see your IP address. How they use text is governed by their own terms; for example, Gemini's free tier may use the text to improve Google's products. Read the chosen service's terms before enabling it.

**Stored on your device** (Firefox `storage.local` only, not synced): the on/off switch, your API keys and online-translation settings, and the list of sites you enabled. They are removed by "Remove key" or by uninstalling the add-on.

**Permissions.** Access to other websites and to translation services is requested only with your explicit consent, per site or service. When asked, Firefox also states that website content will be transmitted.

**Contact:** the Issues page of this GitHub repository.
