# Maqola-AI — ilmiy maqolalarni AI bilan tahlil qilish

Ilmiy maqolalar bilan ishlashni avtomatlashtiradigan platforma: maqolaga **annotatsiya**
yozib beradi, **kalit so'zlar** ajratadi, **adabiyotlar (manbalar)** taklif qiladi va
maqolani **IMRAD** (Introduction, Methods, Results, Discussion) strukturasi bo'yicha
tahlil qilib, qayta ishlangan variantini beradi.

## Asosiy imkoniyatlar

- Maqola holatlari: qoralama → topshirilgan → nashr etilgan (`Article.status`)
- Bir maqolaga bir nechta AI-annotatsiya varianti, kerakligini tanlash mumkin
  (`AnnotationSuggestion.is_selected`)
- AI taklif qilgan manbalar: sarlavha, URL, yil, parcha (`AISource`)
- IMRAD bo'yicha to'liq taqriz va qayta yozilgan matn (`IMRADReview`)
- Mavzular bo'yicha guruhlash (`Topic`) va kalit so'zlar (`Keyword`)

## Texnologiyalar

- **Python, Django 5** — backend
- **LLM integratsiyasi** — annotatsiya, kalit so'z, manba va IMRAD tahlil generatsiyasi
- **Frontend** — alohida `frontend/` papkada (JavaScript)

## Loyiha tuzilishi

```
config/    — Django sozlamalari
maqola/    — asosiy app: Article, AnnotationSuggestion, AISource, IMRADReview, Keyword
frontend/  — foydalanuvchi interfeysi
```

## Ishga tushirish

```bash
pip install -r requirements.txt
cp .env.example .env   # API kalitlarni to'ldiring
python manage.py migrate
python manage.py runserver
```
