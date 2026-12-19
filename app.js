const prayers = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
const fallbackTimes = ["05:15", "12:15", "15:30", "17:55", "19:20"];
const todayKey = new Date().toISOString().slice(0, 10);

let deferredPrompt;
let prayerTimes = [...fallbackTimes];

const saved = JSON.parse(localStorage.getItem(`prayers-${todayKey}`) || "[]");
const prayerList = document.querySelector("#prayerList");

function renderPrayers() {
  prayerList.innerHTML = "";
  prayers.forEach((name, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `prayer-card ${saved.includes(index) ? "completed" : ""}`;
    card.setAttribute("aria-pressed", String(saved.includes(index)));
    card.innerHTML = `
      <strong>${name}</strong>
      <time>${formatTime(prayerTimes[index])}</time>
      <span>${saved.includes(index) ? "✓" : ""}</span>
    `;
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
  localStorage.setItem(`prayers-${todayKey}`, JSON.stringify(saved));
  renderPrayers();
}

function updateProgress() {
  document.querySelector("#progressText").textContent = `${saved.length} من 5`;
  document.querySelector("#progressBar").style.width = `${saved.length * 20}%`;
  document.querySelector("#miniStreak").textContent = saved.length === 5 ? "1" : "0";
}

function formatTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes);
  return date.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}

function updateNextPrayer() {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  let nextIndex = prayerTimes.findIndex(time => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes > nowMinutes;
  });
  if (nextIndex < 0) nextIndex = 0;
  document.querySelector("#nextPrayerName").textContent = prayers[nextIndex];
  document.querySelector("#nextPrayerTime").textContent = formatTime(prayerTimes[nextIndex]);
  document.querySelector("#phoneDate").textContent =
    now.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
}

async function loadPrayerTimes() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(async position => {
    try {
      const { latitude, longitude } = position.coords;
      const response = await fetch(
        `https://api.aladhan.com/v1/timings?latitude=${latitude}&longitude=${longitude}&method=5`
      );
      if (!response.ok) throw new Error("تعذر جلب مواقيت الصلاة");
      const data = await response.json();
      const timings = data.data.timings;
      prayerTimes = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].map(key =>
        timings[key].split(" ")[0]
      );
      renderPrayers();
    } catch (error) {
      console.warn(error.message);
    }
  });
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

document.querySelector("#installButton").addEventListener("click", installApp);
document.querySelector("#installButtonBottom").addEventListener("click", installApp);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}

renderPrayers();
loadPrayerTimes();
