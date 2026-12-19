# رفيق الصلاة | Rafiq Al-Salah

مشروع إسلامي يحتوي على تطبيق Android وموقع مستقل.

## المجلدات

- `app/`: مشروع React وCapacitor لتطبيق Android.
- `app/android/`: مشروع Android المرتبط بالتطبيق.
- `website-new/`: مصدر الموقع المستقل.
- `shared-data/`: مصادر البيانات: القرآن والأذكار والأدعية ومعلومات المصادر.
- `deliverables/`: نسخ التسليم، ويشمل APK المبني للاختبار.
- جذر المستودع: نسخة الموقع المبنية المنشورة على GitHub Pages.

## تشغيل التطبيق

```powershell
cd app
npm install
npm run dev
npm run build
```

## تشغيل الموقع

```powershell
cd website-new
npm install
npm run dev
```

أو بناء النسخة المنشورة:

```powershell
npm run build
```

## بناء APK

تأكد من إعداد Android SDK، ثم نفّذ:

```powershell
cd app
npm install
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

نسخة APK الناتجة:

```text
app/android/app/build/outputs/apk/debug/app-debug.apk
```

نسخة التسليم الحالية:

```text
deliverables/Rafiq-Al-Salah-v1.0.apk
```

نسخة APK المنشورة:

```text
downloads/Rafiq-Al-Salah.apk
```

## البيانات الدينية

- القرآن الكريم: `shared-data/quran-uthmani.json` ونسخ الموقع داخل `data/`.
- الأذكار والأدعية: `shared-data/adhkar.json` و`shared-data/duas.json`.
- مواقيت الصلاة: تحسب داخل التطبيق والموقع باستخدام مكتبة Adhan والإحداثيات التي يختارها المستخدم.

لم يتم تضمين ملف أذان مرخص أو ملف تلاوة صوتية. الإشعارات والتثبيت الفعلي على الهاتف تحتاج اختبار جهاز Android. نسخة APK الحالية Debug للاختبار وليست نسخة Store Release.
