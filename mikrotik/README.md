# MikroTik RouterOS & Supabase Integration Guide

## 1. إعداد MikroTik Walled Garden
للسماح للمشتركين بفتح البوابة وتطبيقات المحافظ قبل تسجيل الدخول بالكرت، أضف النطاقات التالية في MikroTik:
```rsc
/ip hotspot walled-garden
add dst-host=*.supabase.co action=allow
add dst-host=YOUR_PORTAL_DOMAIN action=allow
```

## 2. رفع صفحة التوجيه
1. عدّل ملف `mikrotik/login.html` وضع رابط البوابة ومعرف الشبكة (`YOUR_NETWORK_SLUG`).
2. ارفع الملف إلى مجلد `hotspot/` داخل الراوتر عبر WinBox أو FTP.
3. تأكد من تطابق أسماء السرعات/البروفايلات في لوحة الإدارة مع أسماء `User Profiles` في MikroTik.
