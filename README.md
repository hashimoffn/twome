# TwoMe — Paralel Universe Qərar Simulyatoru

**TwoMe** istifadəçinin qərarsız qaldığı iki seçimi (**Kainat A** və **Kainat B**) xarakter profilinə və kontekstinə uyğun olaraq **1 Gün · 1 Ay · 1 İl** zaman xətləri və **Realist / Ən yaxşı / Ən pis** ssenariləri üzrə simulyasiya edən, sonda isə istifadəçini **"Gələcəkdəki İki Özü"** ilə danışdıran interaktiv veb-tətbiqdir.

## Modulyar Struktur

```text
twome/
├── index.html          # 6 addımlı tam Azərbaycan dilli interfeys
├── style.css           # #0D0E12 tünd fon, nöqtəli grid, A/B neon glassmorphism dizayn
├── server.py           # Lokal Full-Stack server (statik fayllar + /api/status + /api/ai)
├── worker.js           # Cloudflare Worker proxy (bulud yerləşdirməsi üçün)
├── .env                # Gizli GEMINI_API_KEY mühit dəyişəni (.gitignore ilə qorunur)
└── js/
    ├── app.js          # 6 addımlı axın, çatı, Reallıq Yoxlaması və teq redaktorunu idarə edir
    ├── treeRenderer.js # SVG əyriləri ilə birləşən interaktiv qovşaq (node-based tree) xəritəsi
    ├── aiService.js    # Server API, fərdi Gemini/OpenAI açarı və avtomatik model keçidi
    ├── mockEngine.js   # API olmadan da bütün 6 addımı tam işlədən ağıllı Demo/Mock mühərrik
    └── storage.js      # Gizli Profil JSON, dinamik xarakter teqləri və 14 günlük tarixçə
```

## İşə Salma

```bash
cd /home/nurlan/.gemini/antigravity/scratch/twome
python3 server.py
```

Brauzerdə açın: `http://localhost:8765`

- **Canlı AI:** `.env` faylındakı `GEMINI_API_KEY` vasitəsilə dərhal aktivdir.
- **Parametrlər Paneli:** Yuxarı sağdakı **AI Mühərriki** düyməsindən istənilən vaxt fərdi Gemini/OpenAI açarı əlavə edə və ya **Demo / Mock Simulyasiya** rejiminə keçə bilərsiniz.
