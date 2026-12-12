# SMART HOTSPOT PRO

منصة تجارية متكاملة لإدارة شبكات الإنترنت والواي فاي (Multi-Tenant Captive Portal & Voucher Management)، مصممة بهوية فاخرة بالأسود الداكن والذهبي المعدني المتدرج مع دعم كامل للعربية (RTL) والإنجليزية (LTR).

## البنية البرمجية
- `index.html` — بوابة المشتركين (Captive Portal)
- `admin.html` — لوحة تحكم مالك الشبكة (Multi-Tenant Admin Console)
- `server.ts` — خادم Express + Vite مع مصادقة آمنة وعزل كامل بين الشبكات
- `supabase/schema.sql` — جداول ودوال Supabase (`networks`, `cards`, `sales_logs`, `get_public_network`, `redeem_hotspot_card`)
- `mikrotik/login.html` — صفحة توجيه راوتر MikroTik Hotspot

## التشغيل والتطوير
```bash
npm install
npm run dev
```

## البناء والإنتاج
```bash
npm run build
npm start
```

---
إعداد وتصميم. وضاح الزليل — رقم التواصل: 717763050
