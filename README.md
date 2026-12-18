# Detal AR — WebAR Studio

Marker asosida 3D mexanik detallarni ko‘rsatuvchi veb-ilova. ARCore kerak emas, o‘rnatish kerak emas, server kodi yo‘q.

## 1. Loyiha tuzilmasi

```
WebAR-Studio/
├── index.html              asosiy sahifa (HTML)
├── marker-yaratish.html    rasmdan marker.mind yasash sahifasi
├── css/style.css           dizayn
├── js/app.js               3D, AR, tugmalar
├── js/loaders.js           GLB / GLTF / OBJ / STL o‘qish
├── models/gayka.glb        rezbali olti qirrali gayka
├── models/birikma.glb      bolt + shayba + gayka (3 qism)
├── manifest.webmanifest, sw.js, icons/   telefonga o‘rnatish va internetsiz ishlash (PWA)
├── make-sw.sh              fayllar o‘zgargach sw.js ni yangilaydi
├── markers/marker.png      chop etiladigan marker (gayka + naqsh), marker.mind — uning fayli
├── markers/marker-gayka.*  faqat gayka rasmi marker (ilovada «Faqat gayka rasmi bilan»)
├── markers/detal-tozalangan.png  fondan ajratilgan, rangi to‘yintirilgan gayka
├── markers/gayka-rasm.png  asl rasm
└── vendor/                 Three.js r160, MindAR 1.2.5 (CDN kerak emas)
```

## 2. Texnologiya tanlovi

| | MindAR | AR.js |
|---|---|---|
| Marker | istalgan rangli rasm | asosan qora-oq kvadrat (NFT rejimi og‘irroq) |
| Three.js bilan | tayyor integratsiya | qo‘shimcha sozlash |
| O‘z markerini yasash | brauzerning o‘zida | alohida generatorlar |
| ARCore | kerak emas | kerak emas |

Rasmli marker kerak bo‘lgani uchun **MindAR** tanlandi.

## 3. Marker yaratish tartibi

Tayyor marker bor: `markers/marker.png`. Uni 12–18 sm kattalikda, mat qog‘ozga chop eting.

O‘z markeringizni yasash uchun:
1. Saytda **O‘z markerim** tugmasini bosing (`marker-yaratish.html`).
2. Detallari ko‘p, kontrastli rasm tanlang. Oq fondagi yolg‘iz predmet (masalan, faqat gayka rasmi) yomon aniqlanadi — shuning uchun tayyor markerda gayka atrofiga naqsh qo‘shilgan.
3. `marker.mind` ni yuklab oling.
4. Loyihada `markers/marker.mind` va `markers/marker.png` fayllarini yangilariga almashtiring.

## 4. GLB modelni qo‘shish

**Svarka detali:** faylni aynan `models/Svarka_detali.glb` nomi bilan joylang (katta-kichik harflar muhim). Ilova uni o‘zi topadi, birinchi model qilib ochadi va «Svarka detali» tugmasini qo‘shadi. Kodga tegish shart emas.

**Boshqa doimiy model:** faylni `models/` ga qo‘ying va `js/app.js` dagi `BUILTIN` ro‘yxatiga qator qo‘shing:
```js
{ id: 'val', label: 'Val', url: 'models/val.glb' },
```

**Vaqtincha ochish:** ilovadagi **📂 Model yuklash** tugmasi.
- GLB, STL — bitta fayl
- GLTF — `.gltf` + `.bin` + teksturalarni birga tanlang
- OBJ — `.obj` + `.mtl` + teksturalarni birga tanlang (MTL siz OBJ da asl ranglar bo‘lmaydi)

**Birikish** tugmasi ishlashi uchun qismlar faylda alohida mesh bo‘lishi kerak. Agar CAD yoki Blender’da hammasi bitta mesh qilib birlashtirilgan bo‘lsa, ajratib bo‘lmaydi.

## 5. GitHub Pages’ga joylashtirish

1. github.com → **New repository** → nom: `detal-ar` → **Public** → Create.
2. **uploading an existing file** havolasini bosing.
3. `WebAR-Studio` papkasining **ichidagi** hamma fayl va papkalarni sudrab tashlang (`index.html` repozitoriyning ildizida turishi kerak) → **Commit changes**.
4. **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
5. 1–3 daqiqadan keyin: `https://FOYDALANUVCHI_NOMI.github.io/detal-ar/`

Kompyuterda oldindan sinash: papka ichida `python -m http.server 8000`, so‘ng Chrome’da `http://localhost:8000`. `index.html` ni ikki marta bosib ochish ishlamaydi.

## 6. Android telefonda sinov (HONOR X8c)

1. `marker.png` ni chop eting yoki kompyuter ekranida oching.
2. Telefonda Chrome’da GitHub Pages manzilini oching (Telegram ichidagi brauzerda emas).
3. **Kamerani yoqish** → **Ruxsat berish**.
4. Markerga 25–40 sm masofadan, butun marker kadrga sig‘adigan qilib qarating.
5. Tekshirish ro‘yxati:
   - [ ] «Marker topildi» chiqdi va detal ko‘rindi
   - [ ] markerni surganda detal birga suriladi
   - [ ] markerni yopganda detal yo‘qoladi, ochganda qaytadi
   - [ ] Aylantirish — X, Y, Z
   - [ ] Tik qo‘yish
   - [ ] Birikish («Bolt + shayba + gayka» modelida)
   - [ ] Asl holat
   - [ ] Orqaga → Kamerasiz 3D ko‘rish: barmoq bilan aylantirish, ikki barmoq bilan kattalashtirish

## 7. Muammo bo‘lsa

| Belgisi | Yechimi |
|---|---|
| Kamera ochilmaydi | Manzil `https://` ekanini va Chrome’da kamera ruxsatini tekshiring |
| Marker topilmaydi | Yorug‘roq joy, yaltiramaydigan qog‘oz, butun marker kadrda |
| Detal titraydi | Markerni kattaroq chop eting, telefonni sekinroq harakatlantiring |
| Model yuklanmaydi | Fayl nomi va papkasini tekshiring: GitHub katta-kichik harfni farqlaydi |

## 8. Internetsiz ishlash va telefonga o‘rnatish

Sayt PWA sifatida tayyorlangan. Bir marta internet bilan ochilgach, hamma fayl telefon xotirasiga saqlanadi va keyin internetsiz ham ishlaydi (3D, kamera, marker).

1. Android Chrome'da saytni oching va bir necha soniya kuting.
2. Menyu (⋮) → **Ilovani o‘rnatish** (yoki **Bosh ekranga qo‘shish**).
3. Bosh ekrandagi «Detal AR» belgisidan oching.

Fayllarni o‘zgartirsangiz: `sh make-sw.sh`, so‘ng GitHub'ga yuklang. Aks holda telefon eski versiyani ko‘rsatadi.

**APK haqida.** Tayyor `Detal-AR.apk` bu yerda yig‘ilmadi (Android SDK yuklab bo‘lmadi). PWA o‘rniga APK kerak bo‘lsa: https://www.pwabuilder.com ga saytingiz manzilini kiriting → Android → Download.
