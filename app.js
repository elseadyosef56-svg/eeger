// Muslim Libya - Apple Premium v4.0
// Logic for Prayer, Quran (Offline/Online), Tafsir (Live), and Fatwa (Local DB)

const CONFIG = {
    ADHAN_API: 'https://api.aladhan.com/v1/timings',
    QURAN_API: 'https://api.alquran.cloud/v1',
    DEFAULT_LAT: 32.8872,
    DEFAULT_LON: 13.1913
};

// State
const state = {
    settings: JSON.parse(localStorage.getItem('settings') || '{"adhan":true, "sound":"libya"}'),
    prayerData: {},
    points: parseInt(localStorage.getItem('points') || '0'),
    streak: parseInt(localStorage.getItem('streak') || '0')
};

const SURAH_NAMES = ["الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس", "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه", "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم", "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر", "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق", "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة", "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج", "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس", "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد", "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات", "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر", "المسد", "الإخلاص", "الفلق", "الناس"];

// Init
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    // Hide Splash
    setTimeout(() => {
        const splash = document.getElementById('splashScreen');
        if (splash) splash.classList.add('hidden');
    }, 1500);

    initNav();
    initDateTime();
    initPrayer();
    initQuran();
    initTafsir();
    initFatwaSearch();
    initTasbeeh();
    initQibla();
    initSettings();
    initZakat();
    initKhatma(); // Placeholder for now

    // Vitals
    checkStreak();
}

// Support Nav
function initNav() {
    const btns = document.querySelectorAll('.nav-btn:not(.tool-item)');
    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.dataset.section;
            if (!section) return;

            document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

            document.getElementById(section).classList.add('active');
            btn.classList.add('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    // Tool menu items
    document.querySelectorAll('.tool-item').forEach(item => {
        item.addEventListener('click', () => {
            const section = item.dataset.section;
            document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
            document.getElementById(section).classList.add('active');
            document.getElementById('toolsMenu').classList.add('hidden');

            // Sync bottom nav
            document.querySelectorAll('.bottom-nav .nav-btn').forEach(b => {
                if (b.dataset.section === section) b.classList.add('active');
                else b.classList.remove('active');
            });
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    const fab = document.getElementById('menuFab');
    if (fab) fab.addEventListener('click', () => document.getElementById('toolsMenu').classList.remove('hidden'));
    const close = document.getElementById('closeMenuBtn');
    if (close) close.addEventListener('click', () => document.getElementById('toolsMenu').classList.add('hidden'));
}

// Clock
function initDateTime() {
    const update = () => {
        const now = new Date();
        const opts = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
        document.getElementById('currentTime').textContent = now.toLocaleTimeString('ar-LY', opts);
        document.getElementById('gregorianDate').textContent = now.toLocaleDateString('ar-LY', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        try {
            document.getElementById('hijriDate').textContent = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
        } catch (e) { }
    };
    update();
    setInterval(update, 1000);
}

// Prayer Core
function initPrayer() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            p => fetchPrayer(p.coords.latitude, p.coords.longitude),
            () => fetchPrayer(CONFIG.DEFAULT_LAT, CONFIG.DEFAULT_LON),
            { timeout: 8000 }
        );
    } else {
        fetchPrayer(CONFIG.DEFAULT_LAT, CONFIG.DEFAULT_LON);
    }
}

async function fetchPrayer(lat, lon) {
    try {
        const res = await fetch(`${CONFIG.ADHAN_API}?latitude=${lat}&longitude=${lon}&method=5`);
        const data = await res.json();
        if (data.code === 200) {
            state.prayerData = data.data.timings;
            updatePrayerUI();
            startPrayerCountdown();
            fetchCity(lat, lon);
        }
    } catch (e) { console.error(e); }
}

async function fetchCity(lat, lon) {
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=ar`);
        const data = await res.json();
        const city = data.address.city || data.address.town || data.address.suburb || 'ليبيا';
        document.getElementById('cityName').textContent = city;
    } catch (e) { }
}

function updatePrayerUI() {
    const map = { Fajr: 'fajr', Sunrise: 'sunrise', Dhuhr: 'dhuhr', Asr: 'asr', Maghrib: 'maghrib', Isha: 'isha' };
    for (let k in map) {
        const el = document.getElementById(`${map[k]}Time`);
        if (el) el.textContent = state.prayerData[k];
    }
}

function startPrayerCountdown() {
    setInterval(() => {
        const now = new Date();
        const prayers = { 'الفجر': 'Fajr', 'الشروق': 'Sunrise', 'الظهر': 'Dhuhr', 'العصر': 'Asr', 'المغرب': 'Maghrib', 'العشاء': 'Isha' };
        const list = [];
        for (let n in prayers) {
            const [h, m] = state.prayerData[prayers[n]].split(':');
            const d = new Date(); d.setHours(h, m, 0);
            if (d < now) d.setDate(d.getDate() + 1);
            list.push({ name: n, time: d });
        }
        list.sort((a, b) => a.time - b.time);
        const next = list[0];
        document.getElementById('nextPrayerName').textContent = next.name;
        const diff = next.time - now;
        const hh = Math.floor(diff / 3600000);
        const mm = Math.floor((diff % 3600000) / 60000);
        const ss = Math.floor((diff % 60000) / 1000);
        document.getElementById('countdown').textContent = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}`;
    }, 1000);
}

// Quran Search/Load
function initQuran() {
    const sel = document.getElementById('surahSelect');
    if (!sel) return;
    SURAH_NAMES.forEach((n, i) => {
        const opt = document.createElement('option');
        opt.value = i + 1; opt.textContent = `${i + 1}. ${n}`;
        sel.appendChild(opt);
    });
    sel.addEventListener('change', e => {
        if (e.target.value) loadSurahText(e.target.value);
    });
}

async function loadSurahText(num) {
    const area = document.getElementById('quranText');
    area.innerHTML = '<p class="glass" style="text-align:center;">جاري التحميل...</p>';
    try {
        const res = await fetch(`${CONFIG.QURAN_API}/surah/${num}`);
        const data = await res.json();
        let html = `<div style="padding:20px; font-family:'Amiri'; text-align:center;">`;
        if (num != 1 && num != 9) html += `<p style="font-size:1.8rem; color:var(--gold); margin-bottom:20px;">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>`;
        data.data.ayahs.forEach(a => {
            html += `<span style="font-size:2rem; line-height:2.8;">${a.text} <span style="color:var(--gold); font-size:1.2rem;">﴿${a.numberInSurah}﴾</span> </span>`;
        });
        html += `</div>`;
        area.innerHTML = html;
        addPoints(10);
    } catch (e) { area.innerHTML = '<p>خطأ في الاتصال بالكلاود. يرجى مراجعة الإنترنت.</p>'; }
}

// Fatwa DB
function initFatwaSearch() {
    const input = document.getElementById('fatwaSearchInput');
    const area = document.getElementById('fatwaResults');
    const btn = document.getElementById('searchFatwaBtn');

    const doSearch = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) return;
        area.innerHTML = '<div style="text-align:center; padding:30px;"><div class="loader-dot"></div> جاري البحث في فتاوى دار الإفتاء...</div>';

        setTimeout(() => {
            const db = (typeof FATWA_db !== 'undefined' ? FATWA_db : []);
            const res = db.filter(f => f.question.includes(q) || f.answer.includes(q));
            renderResults(res);
        }, 300);
    };

    const renderResults = (res) => {
        area.innerHTML = '';
        if (res.length === 0) {
            area.innerHTML = `<div class="fatwa-card glass"><div class="fatwa-q">عذراً، لم نجد نتائج.</div><div class="fatwa-a">يرجى البحث بكلمة أخرى مثل "صلاة" أو "زكاة".</div></div>`;
            return;
        }
        res.forEach(item => {
            const card = document.createElement('div');
            card.className = 'fatwa-card glass';
            card.innerHTML = `<div class="fatwa-q">❓ ${item.question}</div><div class="fatwa-a">📝 ${item.answer}</div><small class="fatwa-source">المصدر: ${item.source}</small>`;
            area.appendChild(card);
        });
    };

    if (btn) btn.addEventListener('click', doSearch);
    if (input) input.addEventListener('keyup', (e) => { if (e.key === 'Enter') doSearch(); });
}

// Tafsir Live
function initTafsir() {
    const sel = document.getElementById('tafsirSurahSelect');
    const btn = document.getElementById('getTafsirBtn');
    if (!sel) return;

    SURAH_NAMES.forEach((n, i) => {
        const opt = document.createElement('option');
        opt.value = i + 1; opt.textContent = `${i + 1}. ${n}`;
        sel.appendChild(opt);
    });

    if (btn) btn.addEventListener('click', async () => {
        const num = sel.value;
        if (!num) return;
        const area = document.getElementById('tafsirContent');
        area.innerHTML = '<div class="glass" style="text-align:center;">جاري جلب بيانات "قالون" و "الجلالين" من الكلاود...</div>';
        try {
            const tRes = await fetch(`${CONFIG.QURAN_API}/surah/${num}/quran-qaloon`);
            const tData = await tRes.json();
            const fRes = await fetch(`${CONFIG.QURAN_API}/surah/${num}/ar.jalalayn`);
            const fData = await fRes.json();

            let h = `<h2 style="text-align:center; color:var(--gold); margin:20px 0;">سورة ${SURAH_NAMES[num - 1]}</h2>`;
            tData.data.ayahs.forEach((a, i) => {
                h += `<div class="glass" style="margin-bottom:20px; text-align:right;">
                        <p style="font-family:'Amiri'; font-size:1.8rem; line-height:2.4;">${a.text} <span style="color:var(--gold);">(${a.numberInSurah})</span></p>
                        <hr style="border:0.5px solid rgba(255,255,255,0.05); margin:15px 0;">
                        <p style="color:var(--text-sec); font-size:1rem; line-height:1.7;"><strong>التفسير الميسر:</strong> ${fData.data.ayahs[i].text}</p>
                      </div>`;
            });
            area.innerHTML = h;
        } catch (e) { area.innerHTML = '<p>خطأ في المزامنة. يرجى المحاولة لاحقاً.</p>'; }
    });
}

// Smart Compass HUD
function initQibla() {
    const start = document.getElementById('startCompassBtn');
    if (!start) return;
    start.addEventListener('click', async () => {
        if (typeof DeviceOrientationEvent.requestPermission === 'function') {
            const ok = await DeviceOrientationEvent.requestPermission();
            if (ok === 'granted') startListening();
        } else startListening();
        start.style.display = 'none';
    });

    const startListening = () => {
        navigator.geolocation.getCurrentPosition(p => {
            const lat = p.coords.latitude, lon = p.coords.longitude;
            const q = calcQ(lat, lon);
            document.getElementById('qiblaAngle').textContent = Math.round(q) + '°';
            document.getElementById('qiblaMarker').style.transform = `translate(-50%, 0) rotate(${q}deg)`;

            window.addEventListener('deviceorientationabsolute', e => {
                const h = e.alpha || e.webkitCompassHeading;
                if (h !== undefined) {
                    document.getElementById('phoneHeading').textContent = Math.round(h) + '°';
                    document.getElementById('compassDial').style.transform = `rotate(${-h}deg)`;
                }
            }, true);
        });
    };

    const calcQ = (lat, lon) => {
        const kLat = 21.4225, kLon = 39.8262;
        const φ1 = lat * Math.PI / 180, φ2 = kLat * Math.PI / 180;
        const Δλ = (kLon - lon) * Math.PI / 180;
        const y = Math.sin(Δλ) * Math.cos(φ2);
        const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
        return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    };
}

// Minimal helpers
function initTasbeeh() {
    let c = 0; const btn = document.getElementById('tasbeehBtn'); const dp = document.getElementById('counterDisplay');
    if (btn) btn.addEventListener('click', () => { c++; dp.textContent = c; if (c % 33 === 0 && navigator.vibrate) navigator.vibrate(200); });
}
function initZakat() {
    const btn = document.getElementById('calcZakatBtn');
    if (btn) btn.addEventListener('click', () => {
        const cash = parseFloat(document.getElementById('cashAmount').value) || 0;
        document.getElementById('zakatResult').classList.remove('hidden');
        document.getElementById('zakatDue').textContent = (cash * 0.025).toFixed(2) + ' د.ل';
    });
}
function initSettings() { }
function initKhatma() { }
function initDuas() { }
function addPoints(v) { state.points += v; localStorage.setItem('points', state.points); }
function checkStreak() {
    const d = new Date().toDateString();
    if (state.lastVisit !== d) { state.streak++; state.lastVisit = d; localStorage.setItem('streak', state.streak); localStorage.setItem('lastVisit', d); }
    if (document.getElementById('streakDays')) document.getElementById('streakDays').textContent = state.streak;
}
