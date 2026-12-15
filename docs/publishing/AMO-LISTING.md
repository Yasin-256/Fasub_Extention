# Text for the AMO Developer Hub forms (copy and paste)

## Name
FaSub — Persian subtitles

## Summary (max 250 characters)
Persian subtitles for YouTube and other HTML5 videos. Translates the video's existing English captions offline on your device. Optional online translation with your own API key.

## Description (English)
FaSub shows live Persian (Farsi) subtitles on top of videos.

• YouTube: reads the captions the player already loads (manual or automatic) and translates them line by line.
• Other sites: works on sites you enable one by one, using the site's own subtitle tracks (TextTrack, VTT, SRT).
• Offline by default: English → Persian translation runs on your device (Mozilla's Bergamot engine and model). No account and no key needed.
• Optional online translation: add your own Gemini or Microsoft Translator API key for better quality and other source languages. If the online service is slow, fails or runs out of quota, FaSub switches to offline translation immediately and returns to online later.
• Right-to-left layout, Vazirmatn font, light and dark themes, keyboard accessible.

Limits: it needs existing captions; it does not generate subtitles from audio. Live streams without captions show nothing to translate.

Privacy: no analytics, no accounts. Subtitle text leaves your device only if you add an API key. See the privacy policy.

## Description (فارسی)
FaSub زیرنویس فارسی را زنده روی ویدیو نشان می‌دهد. در یوتیوب، زیرنویسی را که خود پلیر می‌گیرد (دستی یا خودکار) خط‌به‌خط ترجمه می‌کند و در سایت‌های دیگر فقط برای سایت‌هایی کار می‌کند که شما فعال کنید. ترجمه‌ی پیش‌فرض آفلاین و روی دستگاه خودتان است. اگر بخواهید، با کلید API خودتان ترجمه‌ی آنلاین (Gemini یا Microsoft) را هم روشن می‌کنید؛ با هر خطا یا کندی، خودکار آفلاین می‌شود. فقط وقتی کلید بگذارید، متن زیرنویس (نه صدا) به سرویس انتخابی فرستاده می‌شود.

## Categories (choose in the form)
Language Support (and, if offered, Photos, Music & Videos)

## License
Mozilla Public License 2.0

## Privacy policy
Paste the contents of `PRIVACY.md` (both languages).

## Support
The Issues page of the GitHub repository.

## Notes to reviewer
```
How to test (no account or key needed):
1. Install, open any YouTube video that has English captions (manual or automatic).
2. Within a few seconds Persian subtitles appear over the video. The popup shows "offline translation is active".
3. The online section of the popup is optional; leave it empty for the offline path.

Source and build: the source package is attached; see SOURCE-BUILD.md. JavaScript is bundled with Vite
(minify: false) and is readable. Binary files and their provenance are listed in SOURCE-BUILD.md and
THIRD_PARTY_NOTICES.md (Bergamot WASM taken verbatim from npm @browsermt/bergamot-translator 0.4.9, with SHA-256;
Mozilla's en-fa model, SHA-256 verified; Vazirmatn font). No remote code, no eval; 'wasm-unsafe-eval' is only for
instantiating the bundled Bergamot WebAssembly.

Permissions:
- webRequest + webRequestBlocking + webRequestFilterResponse on https://www.youtube.com/*: the listener passes the
  response bytes of YouTube's own caption request (/api/timedtext) through unchanged first, and keeps a copy to parse
  the captions. Nothing else is read or modified.
- storage: on/off switch, optional API keys and settings.
- scripting + optional_host_permissions (http/https): per-site opt-in. The user presses "Enable for this site" in the
  popup; Firefox asks for that one origin; only then a content script is registered for it. Never requested at install.
- optional host permissions for generativelanguage.googleapis.com and api.cognitive.microsofttranslator.com: requested
  only when the user saves their own API key for that service. data_collection_permissions: required "none";
  optional "websiteContent" (subtitle text sent to the chosen service, only after the user adds a key).
- The popup page, font and logos are local. No telemetry, no analytics.

The AMO build intentionally excludes an experimental unofficial Google endpoint that exists only in the developer build.
```

## Screenshots to take (listed submission)
1. YouTube video with Persian subtitles over it (dark and light page if possible).
2. The popup, status bar showing "ترجمه‌ی آفلاین فعال است." with all sections open.
3. The popup's online-translation section (key field empty).
4. A non-YouTube page with the per-site "Enable for this site" button.
