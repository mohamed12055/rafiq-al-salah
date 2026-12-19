const PRAYERS = [
  { name: "الفجر", key: "Fajr" },
  { name: "الظهر", key: "Dhuhr" },
  { name: "العصر", key: "Asr" },
  { name: "المغرب", key: "Maghrib" },
  { name: "العشاء", key: "Isha" }
];

const todayKey = new Date().toLocaleDateString("en-CA");
const saved = JSON.parse(localStorage.getItem(`prayer-log:${todayKey}`) || "[]");
let prayerTimes = null;
let deferredPrompt = null;

const prayerList = document.querySelector("#prayerList");

function formatTime(time) {
  if (!time) return "--:--";
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "--:--";
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}

function renderPrayers() {
  prayerList.innerHTML = "";
  PRAYERS.forEach((prayer, index) => {
    const card = document.createElement("button");
    const completed = saved.includes(index);
    card.type = "button";
    card.className = `prayer-card ${completed ? "completed" : ""}`;
    card.setAttribute("aria-pressed", String(completed));
    card.innerHTML = `<strong>${prayer.name}</strong><time>${prayerTimes ? formatTime(prayerTimes[prayer.key]) : "بانتظار الموقع"}</time><span>${completed ? "✓" : ""}</span>`;
    card.addEventListener("click", () => togglePrayer(index));
    prayerList.appendChild(card);
  });
  updateProgress();
  updateNextPrayer();
}

function togglePrayer(index) {
  const position = saved.indexOf(index);
  if (position >= 0) saved.splice(position, 1);
  else saved.push(index);
  localStorage.setItem(`prayer-log:${todayKey}`, JSON.stringify(saved));
  updateStreak();
  renderPrayers();
}

function updateProgress() {
  document.querySelector("#progressText").textContent = `${saved.length} من 5`;
  document.querySelector("#progressBar").style.width = `${saved.length * 20}%`;
  document.querySelector("#miniPrayers").textContent = saved.length;
  updateStreak();
}

function updateStreak() {
  let streak = 0;
  const cursor = new Date();
  for (;;) {
    const key = cursor.toLocaleDateString("en-CA");
    const day = JSON.parse(localStorage.getItem(`prayer-log:${key}`) || "[]");
    if (day.length < 5) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  document.querySelector("#miniStreak").textContent = streak;
}

function updateNextPrayer() {
  const phoneDate = document.querySelector("#phoneDate");
  phoneDate.textContent = new Date().toLocaleDateString("ar-EG", {
    weekday: "long", day: "numeric", month: "long"
  });
  if (!prayerTimes) return;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  let found = null;
  for (const prayer of PRAYERS) {
    const time = prayerTimes[prayer.key];
    if (!time) continue;
    const [hours, minutes] = time.split(":").map(Number);
    if (hours * 60 + minutes > nowMinutes) {
      found = prayer;
      break;
    }
  }
  if (!found) found = PRAYERS[0];
  document.querySelector("#nextPrayerName").textContent = found.name;
  document.querySelector("#nextPrayerTime").textContent = formatTime(prayerTimes[found.key]);
}

async function loadCachedPrayerTimes() {
  const cached = JSON.parse(localStorage.getItem("prayer-times-cache") || "null");
  if (cached?.timings) {
    prayerTimes = cached.timings;
    document.querySelector("#locationNote").textContent =
      `مواقيت مخزنة آخر مرة بتاريخ ${cached.date || "غير معروف"}؛ حدّث الموقع للحصول على المواقيت الأحدث.`;
    renderPrayers();
  }
}

async function getLocationAndPrayerTimes() {
  const note = document.querySelector("#locationNote");
  if (!navigator.geolocation) {
    note.textContent = "تحديد الموقع غير مدعوم في هذا المتصفح. يمكنك تثبيت التطبيق واستخدامه دون مواقيت موقعية.";
    return;
  }
  note.textContent = "جارٍ تحديد الموقع وطلب مواقيت الصلاة…";
  navigator.geolocation.getCurrentPosition(async position => {
    try {
      const { latitude, longitude } = position.coords;
      const response = await fetch(
        `https://api.aladhan.com/v1/timings?latitude=${latitude}&longitude=${longitude}&method=5&calendarMethod=UAQ`
      );
      if (!response.ok) throw new Error("تعذر الاتصال بخدمة مواقيت الصلاة.");
      const payload = await response.json();
      prayerTimes = payload.data.timings;
      const date = payload.data.date?.readable || new Date().toLocaleDateString("ar-EG");
      localStorage.setItem("prayer-times-cache", JSON.stringify({ timings: prayerTimes, date }));
      note.textContent = `تم تحديث المواقيت بتاريخ ${date}.`;
      renderPrayers();
    } catch (error) {
      note.textContent = `${error.message} ستبقى المواقيت المخزنة متاحة إن وجدت.`;
    }
  }, () => {
    note.textContent = "تم رفض إذن الموقع أو تعذر تحديده. لا يمكن حساب مواقيت دقيقة دون الإذن أو إدخال المدينة يدوياً.";
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 });
}

async function loadAdhkar() {
  try {
    const response = await fetch("data/adhkar.json");
    if (!response.ok) throw new Error("تعذر تحميل ملف الأذكار.");
    const groups = await response.json();
    const tabs = document.querySelector("#adhkarTabs");
    const list = document.querySelector("#adhkarList");
    tabs.innerHTML = "";
    list.innerHTML = "";

    function renderGroup(group) {
      list.innerHTML = group.items.map((item, index) => `
        <article class="dhikr-card">
          <div class="dhikr-count"><span id="count-${group.id}-${index}">${item.count}</span><small>التكرار</small></div>
          <div><p>${item.text}</p><small>${item.reference}</small></div>
          <button type="button" data-group="${group.id}" data-index="${index}" data-count="${item.count}" aria-label="بدء عداد الذكر">عدّ</button>
        </article>
      `).join("");
      list.querySelectorAll("button").forEach(button => {
        let remaining = Number(button.dataset.count);
        button.addEventListener("click", () => {
          remaining -= 1;
          const count = document.querySelector(`#count-${button.dataset.group}-${button.dataset.index}`);
          count.textContent = remaining > 0 ? remaining : "تم";
          button.disabled = remaining <= 0;
          if (remaining <= 0) button.textContent = "تم";
        });
      });
    }

    groups.forEach((group, index) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.textContent = group.title;
      tab.className = index === 0 ? "active" : "";
      tab.addEventListener("click", () => {
        tabs.querySelectorAll("button").forEach(item => item.classList.remove("active"));
        tab.classList.add("active");
        renderGroup(group);
      });
      tabs.appendChild(tab);
    });
    renderGroup(groups[0]);
  } catch (error) {
    document.querySelector("#adhkarList").textContent = error.message;
  }
}

let quranData = null;

async function loadQuran() {
  const card = document.querySelector("#quranCard");
  try {
    const response = await fetch("data/quran-uthmani.json");
    if (!response.ok) throw new Error("تعذر تحميل محتوى القرآن المرفق.");
    const payload = await response.json();
    quranData = payload.data;
    const select = document.querySelector("#surahSelect");
    select.innerHTML = quranData.surahs.map(surah =>
      `<option value="${surah.number}">${surah.number}. ${surah.name}</option>`
    ).join("");
    select.addEventListener("change", () => renderSurah(Number(select.value)));
    document.querySelector("#quranSearch").addEventListener("input", searchQuran);
    renderSurah(1);
  } catch (error) {
    card.textContent = error.message;
  }
}

function renderSurah(number, search = "") {
  const surah = quranData.surahs.find(item => item.number === number);
  const card = document.querySelector("#quranCard");
  const ayahs = surah.ayahs.filter(ayah => !search || ayah.text.includes(search));
  card.innerHTML = `<header><h3>${surah.name}</h3><span>${surah.revelationType === "Meccan" ? "مكية" : "مدنية"} • ${surah.ayahs.length} آية</span></header>` +
    ayahs.map(ayah => `<p class="ayah"><span>${ayah.text}</span><b>﴿${ayah.numberInSurah}﴾</b></p>`).join("") +
    (ayahs.length === 0 ? "<p>لا توجد آيات تطابق البحث.</p>" : "");
}

function searchQuran(event) {
  const number = Number(document.querySelector("#surahSelect").value);
  renderSurah(number, event.target.value.trim());
}

function saveDua() {
  const value = document.querySelector("#duaText").value.trim();
  localStorage.setItem("private-dua", value);
  document.querySelector("#duaSaved").textContent =
    value ? "تم حفظ الدعاء على هذا الجهاز فقط." : "تم مسح الدعاء المحفوظ.";
}

function updateNetworkStatus() {
  document.querySelector("#networkStatus").textContent =
    navigator.onLine ? "متصل بالإنترنت • يمكن تحديث المواقيت" : "بدون إنترنت • تظهر البيانات المخزنة والمحتوى المرفق";
}

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredPrompt = event;
});

async function installApp() {
  if (!deferredPrompt) {
    alert("افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».");
    return;
  }
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
}

document.querySelector("#phoneLocation").addEventListener("click", getLocationAndPrayerTimes);
document.querySelector("#installButton").addEventListener("click", installApp);
document.querySelector("#installButtonBottom").addEventListener("click", installApp);
document.querySelector("#saveDua").addEventListener("click", saveDua);
document.querySelector("#duaText").value = localStorage.getItem("private-dua") || "";

async function updateApkLink() {
  const link = document.querySelector("#apkLink");
  const apkUrl = "downloads/Rafiq-Al-Salah-v1.0.0.apk";
  try {
    const response = await fetch(apkUrl, { method: "HEAD" });
    if (!response.ok) throw new Error("APK not available");
    link.href = apkUrl;
    link.download = "Rafiq-Al-Salah-v1.0.0.apk";
    link.textContent = "تحميل APK v1.0.0";
    link.classList.remove("unavailable");
    link.removeAttribute("aria-disabled");
  } catch {
    link.addEventListener("click", event => event.preventDefault());
  }
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}

updateNetworkStatus();
loadCachedPrayerTimes();
renderPrayers();
loadAdhkar();
loadQuran();
updateApkLink();
