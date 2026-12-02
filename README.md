# CarHP — سجل صيانة السيارة (v0.1)

تطبيق ويب (PWA) بيشتغل على الموبايل من غير إنترنت، والبيانات محفوظة على الجهاز بس (IndexedDB).

## الملفات
- `index.html` الواجهة والتصميم
- `app.js` منطق التطبيق
- `i18n.js` الترجمات (عربي + English). لإضافة لغة: انسخ بلوك `en` وترجمه وضيفه في `LANGS`.
- `sw.js` بيخلي التطبيق يشتغل أوفلاين
- `manifest.webmanifest` و `icons/` لتثبيت التطبيق ولنشره على Google Play

## تجربته على الكمبيوتر
`python3 -m http.server` جوه الفولدر، وافتح http://localhost:8000

## خطوات النشر على Google Play (لسه ما اتعملتش)
1. رفع الفولدر على استضافة https (مثلاً GitHub Pages).
2. تحويله لتطبيق أندرويد (TWA) بأداة PWABuilder أو Bubblewrap → ملف .aab
3. إضافة ملف `.well-known/assetlinks.json` على الاستضافة.
4. حساب Google Play Developer (رسوم مرة واحدة 25$) ورفع الـ .aab مع سياسة الخصوصية وصور المتجر.
