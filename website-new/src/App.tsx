import { useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Qibla as calculateQibla } from 'adhan'
import './App.css'

type Lang='ar'|'en'
type Surah={number:number;name:string;englishName:string;revelationType:string;ayahs:{number:number;numberInSurah:number;text:string}[]}
type Dhikr={id:string;category:string;categoryEn:string;text:string;count:number;source:string}
type Dua={id:string;category:string;categoryEn:string;text:string;source:string;type:string}

const copy={ar:{home:'الرئيسية',prayers:'المواقيت',quran:'القرآن',adhkar:'الأذكار',duas:'الأدعية',qibla:'القبلة',about:'عن المشروع',privacy:'الخصوصية',contact:'تواصل معنا',download:'تحميل التطبيق'},en:{home:'Home',prayers:'Prayer Times',quran:'Quran',adhkar:'Adhkar',duas:'Duas',qibla:'Qibla',about:'About',privacy:'Privacy',contact:'Contact',download:'Download'}}

function Shell(){
  const [lang,setLang]=useState<Lang>(()=>localStorage.getItem('rafiq-lang')==='en'?'en':'ar')
  const [dark,setDark]=useState(()=>localStorage.getItem('rafiq-theme')==='dark')
  useEffect(()=>{localStorage.setItem('rafiq-lang',lang);document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr'},[lang])
  useEffect(()=>{localStorage.setItem('rafiq-theme',dark?'dark':'light')},[dark])
  const c=copy[lang]
  return <div className={dark?'site dark':'site'}><header className="top"><nav className="nav"><NavLink to="/" className="brand"><img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" /><strong>{lang==='ar'?'رفيق الصلاة':'Rafiq Al-Salah'}</strong></NavLink><button className="menu-label" aria-label="القائمة">☰</button><div className="navlinks"><NavLink to="/">{c.home}</NavLink><NavLink to="/prayers">{c.prayers}</NavLink><NavLink to="/quran">{c.quran}</NavLink><NavLink to="/adhkar">{c.adhkar}</NavLink><NavLink to="/duas">{c.duas}</NavLink><NavLink to="/qibla">{c.qibla}</NavLink><NavLink to="/download">{c.download}</NavLink></div><div className="controls"><button onClick={()=>setLang(lang==='ar'?'en':'ar')}>{lang==='ar'?'EN':'عربي'}</button><button onClick={()=>setDark(v=>!v)}>{dark?'☀':'☾'}</button></div></nav></header>
    <Routes><Route path="/" element={<Home lang={lang}/>}/><Route path="/prayers" element={<PrayerPage lang={lang}/>}/><Route path="/quran" element={<QuranPage lang={lang}/>}/><Route path="/adhkar" element={<AdhkarPage lang={lang}/>}/><Route path="/duas" element={<DuasPage lang={lang}/>}/><Route path="/qibla" element={<QiblaPage lang={lang}/>}/><Route path="/download" element={<DownloadPage lang={lang}/>}/><Route path="/about" element={<AboutPage lang={lang}/>}/><Route path="/privacy" element={<PrivacyPage lang={lang}/>}/><Route path="/contact" element={<ContactPage lang={lang}/>}/></Routes>
    <footer><div><strong>{lang==='ar'?'رفيق الصلاة':'Rafiq Al-Salah'}</strong><p>{lang==='ar'?'رفيق يومي للقرآن والصلاة والأذكار.':'A daily companion for prayer, Quran, and remembrance.'}</p></div><nav><NavLink to="/about">{c.about}</NavLink><NavLink to="/privacy">{c.privacy}</NavLink><NavLink to="/contact">{c.contact}</NavLink></nav></footer>
  </div>
}

function usePrayerTimes(){
  const [coords,setCoords]=useState<{lat:number;lon:number}|null>(()=>{try{return JSON.parse(localStorage.getItem('rafiq-coordinates')||'null')}catch{return null}})
  const [method,setMethod]=useState<'MuslimWorldLeague'|'UmmAlQura'>('MuslimWorldLeague')
  const [status,setStatus]=useState('')
  const [times,setTimes]=useState<Record<string,Date>|null>(null)
  const [now,setNow]=useState(new Date())
  useEffect(()=>{const t=setInterval(()=>setNow(new Date()),1000);return()=>clearInterval(t)},[])
  useEffect(()=>{
    if(!coords)return
    const params=method==='MuslimWorldLeague'?CalculationMethod.MuslimWorldLeague():CalculationMethod.UmmAlQura();params.madhab=Madhab.Shafi
    const p=new PrayerTimes(new Coordinates(coords.lat,coords.lon),new Date(),params)
    setTimes({Fajr:p.fajr,Sunrise:p.sunrise,Dhuhr:p.dhuhr,Asr:p.asr,Maghrib:p.maghrib,Isha:p.isha})
  },[coords,method])
  function locate(){
    if(!navigator.geolocation){setStatus('Geolocation is not supported by this browser.');return}
    setStatus('جارٍ تحديد الموقع…')
    navigator.geolocation.getCurrentPosition(pos=>{
      const c={lat:pos.coords.latitude,lon:pos.coords.longitude};setCoords(c);localStorage.setItem('rafiq-coordinates',JSON.stringify(c));setStatus('تم تحديث الموقع.')
    },()=>setStatus('تعذر تحديد الموقع. يمكنك إدخال الإحداثيات.'))
  }
  function manual(value:string){
    const [lat,lon]=value.split(',').map(v=>Number(v.trim()))
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){setStatus('صيغة الإحداثيات غير صحيحة. مثال: 30.0444,31.2357');return}
    const c={lat,lon};setCoords(c);localStorage.setItem('rafiq-coordinates',JSON.stringify(c));setStatus('تم حفظ الإحداثيات.')
  }
  return {times,now,locate,manual,method,setMethod,status}
}

const names=[['الفجر','Fajr'],['الشروق','Sunrise'],['الظهر','Dhuhr'],['العصر','Asr'],['المغرب','Maghrib'],['العشاء','Isha']] as const
function pad(n:number){return String(n).padStart(2,'0')}
function Countdown({times,now,lang}:{times:Record<string,Date>|null;now:Date;lang:Lang}){
  if(!times)return <strong>{lang==='ar'?'حدد الموقع':'Set location'}</strong>
  let next:null|{name:string;date:Date}=null
  for(const [name,key] of names){if(times[key]>now){next={name,date:times[key]};break}}
  if(!next)return <strong>{lang==='ar'?'الفجر القادم':'Next Fajr'}</strong>
  const s=Math.max(0,Math.floor((next.date.getTime()-now.getTime()/1)/1000)-0)
  return <><strong>{next.name}</strong><time dir="ltr">{pad(Math.floor(s/3600))}:{pad(Math.floor(s%3600/60))}:{pad(s%60)}</time></>
}

function Home({lang}:{lang:Lang}){
  const prayer=usePrayerTimes()
  return <><section className="hero-section"><div><p className="eyebrow">{lang==='ar'?'رفيقك اليومي للذكر والصلاة':'Your daily companion for prayer and remembrance'}</p><h1>{lang==='ar'?'حافظ على صلاتك، وقراءة القرآن، وذكر الله.':'Stay mindful through prayer, Quran, and Dhikr.'}</h1><p>{lang==='ar'?'مشروع صدقة جارية، بمحتوى مكتمل دون اتصال للتطبيق وتجربة خفيفة للموقع.':'A sadaqah jariyah project with offline app content and a fast web experience.'}</p><div className="actions"><NavLink to="/download" className="primary">{lang==='ar'?'تحميل التطبيق':'Download App'}</NavLink><NavLink to="/quran" className="secondary">{lang==='ar'?'ابدأ القراءة':'Start Reading'}</NavLink></div></div><div className="hero-times"><small>{lang==='ar'?'الصلاة القادمة':'Next prayer'}</small><Countdown times={prayer.times} now={prayer.now} lang={lang}/></div></section>
  <PrayerStrip prayer={prayer} lang={lang}/>
  <section className="section"><p className="eyebrow dark">{lang==='ar'?'استكشف':'Explore'}</p><h2>{lang==='ar'?'كل ما تحتاجه في مكان واحد':'Everything you need in one place'}</h2><div className="cards3"><NavLink to="/quran"><span>القرآن</span><h3>{lang==='ar'?'القرآن الكريم':'The Quran'}</h3><p>{lang==='ar'?'كل السور والنص البحثي والقراءة الليلية.':'All surahs, search, and night reading.'}</p></NavLink><NavLink to="/adhkar"><span>أذكار</span><h3>{lang==='ar'?'الأذكار':'Adhkar'}</h3><p>{lang==='ar'?'أذكار الصباح والمساء مع عداد.':'Morning and evening adhkar with counters.'}</p></NavLink><NavLink to="/duas"><span>دعاء</span><h3>{lang==='ar'?'الأدعية':'Duas'}</h3><p>{lang==='ar'?'أدعية القرآن والسنة مصنفة.':'Categorized Quranic and Sunnah duas.'}</p></NavLink></div></section></>
}

function PrayerStrip({prayer,lang}:{prayer:ReturnType<typeof usePrayerTimes>;lang:Lang}){
  return <section className="prayer-strip"><div className="section-head"><div><p className="eyebrow dark">{lang==='ar'?'مواقيت اليوم':'Today'}</p><h2>{lang==='ar'?'مواقيت الصلاة':'Prayer Times'}</h2></div><button onClick={prayer.locate}>{lang==='ar'?'تحديد الموقع':'Use Location'}</button></div>{prayer.status&&<p className="status">{prayer.status}</p>}<div className="prayer-grid">{prayer.times?names.map(([ar,key])=>{const d=prayer.times![key];return <article key={key}><small>{lang==='ar'?ar:key}</small><strong dir="ltr">{d.toLocaleTimeString(lang==='ar'?'ar-EG':'en-US',{hour:'2-digit',minute:'2-digit'})}</strong></article>}):<p className="status">{lang==='ar'?'سيتم الحساب بعد تحديد الموقع أو إدخال الإحداثيات.':'Times will be calculated after location setup.'}</p>}</div></section>
}

function PrayerPage({lang}:{lang:Lang}){
  const prayer=usePrayerTimes();const [manual,setManual]=useState('')
  return <main className="page"><h1>{lang==='ar'?'مواقيت الصلاة':'Prayer Times'}</h1><p>{lang==='ar'?'تحسب المواقيت بواسطة مكتبة Adhan وفق الإعداد المختار.':'Times are calculated locally using the Adhan library.'}</p><div className="setup"><button className="primary" onClick={prayer.locate}>{lang==='ar'?'استخدام GPS':'Use GPS'}</button><input value={manual} onChange={e=>setManual(e.target.value)} placeholder="30.0444,31.2357"/><button onClick={()=>prayer.manual(manual)}>{lang==='ar'?'حفظ الإحداثيات':'Save Coordinates'}</button><select value={prayer.method} onChange={e=>prayer.setMethod(e.target.value as 'MuslimWorldLeague'|'UmmAlQura')}><option value="MuslimWorldLeague">{lang==='ar'?'رابطة العالم الإسلامي':'Muslim World League'}</option><option value="UmmAlQura">{lang==='ar'?'أم القرى':'Umm Al-Qura'}</option></select></div><p className="status">{prayer.status}</p><PrayerStrip prayer={prayer} lang={lang}/></main>
}

function QuranPage({lang}:{lang:Lang}){
  const [surahs,setSurahs]=useState<Surah[]>([]);const [selected,setSelected]=useState(1);const [search,setSearch]=useState('');const [font,setFont]=useState(22)
  useEffect(()=>{fetch(`${import.meta.env.BASE_URL}data/quran-uthmani.json`).then(r=>r.json()).then(p=>setSurahs(p.data.surahs)).catch(()=>setSurahs([]))},[])
  const surah=surahs.find(s=>s.number===selected)
  const ayahs=surah?.ayahs.filter(a=>!search||a.text.includes(search))||[]
  return <main className="page"><header className="pagehead"><div><p className="eyebrow dark">Tanzil / Uthmani</p><h1>{lang==='ar'?'القرآن الكريم':'The Noble Quran'}</h1></div><label>{lang==='ar'?'حجم الخط':'Font size'}<input type="range" min="18" max="32" value={font} onChange={e=>setFont(Number(e.target.value))}/></label></header><div className="quran-layout"><aside>{surahs.map(s=><button className={selected===s.number?'active':''} key={s.number} onClick={()=>setSelected(s.number)}><b>{s.number}</b><span>{lang==='ar'?s.name:s.englishName}</span></button>)}</aside><article><input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={lang==='ar'?'ابحث في السورة':'Search this surah'}/>{surah?<><h2>{lang==='ar'?surah.name:surah.englishName}</h2><div className="ayahs" style={{fontSize:font}}>{ayahs.map(a=><p key={a.number}><span>{a.text}</span><button onClick={()=>navigator.clipboard.writeText(a.text)} title="نسخ">ﭽ{a.numberInSurah}﴾</button></p>)}</div></>:<p>{lang==='ar'?'جارٍ تحميل النص المرفق…':'Loading bundled text…'}</p>}</article></div></main>
}

function AdhkarPage({lang}:{lang:Lang}){
  const [items,setItems]=useState<Dhikr[]>([]);const [category,setCategory]=useState('الصباح');const [counts,setCounts]=useState<Record<string,number>>({})
  useEffect(()=>{fetch(`${import.meta.env.BASE_URL}data/adhkar.json`).then(r=>r.json()).then(setItems).catch(()=>setItems([]))},[])
  const categories=[...new Set(items.map(i=>i.category))]
  return <main className="page"><h1>{lang==='ar'?'الأذكار':'Adhkar'}</h1><div className="tabs">{categories.map(c=><button className={category===c?'active':''} key={c} onClick={()=>setCategory(c)}>{lang==='ar'?c:items.find(i=>i.category===c)?.categoryEn||c}</button>)}</div><div className="cards">{items.filter(i=>i.category===category).map(i=>{const remaining=counts[i.text]??i.count;return <article key={i.text}><p>{i.text}</p><small>{i.source}</small><div><button onClick={()=>setCounts(v=>({...v,[i.text]:Math.max(0,remaining-1)}))}>{remaining===0?(lang==='ar'?'تم':'Done'):remaining}</button><button onClick={()=>navigator.clipboard.writeText(i.text)}>{lang==='ar'?'نسخ':'Copy'}</button><button onClick={()=>setCounts(v=>({...v,[i.text]:i.count}))}>{lang==='ar'?'إعادة':'Reset'}</button></div></article>})}</div></main>
}

function DuasPage({lang}:{lang:Lang}){
  const [items,setItems]=useState<Dua[]>([]);const [search,setSearch]=useState('')
  useEffect(()=>{fetch(`${import.meta.env.BASE_URL}data/duas.json`).then(r=>r.json()).then(setItems).catch(()=>setItems([]))},[])
  return <main className="page"><h1>{lang==='ar'?'الأدعية':'Duas'}</h1><input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={lang==='ar'?'ابحث في الأدعية':'Search duas'}/><div className="cards">{items.filter(i=>i.text.includes(search)||i.category.includes(search)||i.categoryEn.toLowerCase().includes(search.toLowerCase())).map(i=><article key={i.id}><p>{i.text}</p><small>{lang==='ar'?i.category:i.categoryEn} • {i.source}</small><div><button onClick={()=>navigator.clipboard.writeText(i.text)}>{lang==='ar'?'نسخ':'Copy'}</button></div></article>)}</div></main>
}

function QiblaPage({lang}:{lang:Lang}){
  const [coords,setCoords]=useState<{lat:number;lon:number}|null>(null);const [heading,setHeading]=useState<number|null>(null);const [supported,setSupported]=useState<boolean|null>(null)
  useEffect(()=>{try{setCoords(JSON.parse(localStorage.getItem('rafiq-coordinates')||'null'))}catch{};if(!('DeviceOrientationEvent' in window)){setSupported(false);return}setSupported(true);const h=(e:DeviceOrientationEvent&{webkitCompassHeading?:number})=>setHeading(typeof e.webkitCompassHeading==='number'?e.webkitCompassHeading:typeof e.alpha==='number'?360-e.alpha:null);window.addEventListener('deviceorientation',h as EventListener);return()=>window.removeEventListener('deviceorientation',h as EventListener)},[])
  const angle=coords?calculateQibla(new Coordinates(coords.lat,coords.lon)):null
  return <main className="page"><h1>{lang==='ar'?'اتجاه القبلة':'Qibla Direction'}</h1>{!coords?<p className="notice">{lang==='ar'?'حدد موقعك أولًا من صفحة مواقيت الصلاة.':'Set your location on the prayer-times page first.'}</p>:supported===false?<p className="notice">{lang==='ar'?'هذا الجهاز لا يوفر بوصلة موثوقة.':'This device does not provide a reliable compass sensor.'}</p>:<section className="compass"><div className="dial" style={{transform:`rotate(${heading===null||angle===null?0:angle-heading}deg)`}}>الكعبة</div><p>{lang==='ar'?'زاوية القبلة':'Qibla angle'}: {angle?.toFixed(1)}°</p><small>{lang==='ar'?'المعايرة: ابتعد عن المعادن والمغناطيس ثم حرّك الهاتف بشكل رقم 8.':'Calibration: move away from metal and move the phone in a figure eight.'}</small></section>}</main>
}

function DownloadPage({lang}:{lang:Lang}){
  const [apk,setApk]=useState(false)
  useEffect(()=>{fetch(`${import.meta.env.BASE_URL}downloads/Rafiq-Al-Salah.apk`,{method:'HEAD'}).then(r=>setApk(r.ok)).catch(()=>setApk(false))},[])
  return <main className="page"><section className="download-hero"><div><p className="eyebrow">Android</p><h1>{lang==='ar'?'حمّل رفيق الصلاة':'Download Rafiq Al-Salah'}</h1><p>{lang==='ar'?'تطبيق يعمل دون اتصال للقرآن والأذكار والتتبع.':'An offline-friendly app for Quran, adhkar, and daily tracking.'}</p>{apk?<a className="primary" href={`${import.meta.env.BASE_URL}downloads/Rafiq-Al-Salah.apk`} download>{lang==='ar'?'تحميل APK':'Download APK'}</a>:<button className="secondary" disabled>{lang==='ar'?'APK قيد أو لم يتم بناؤه بعد':'APK not available yet'}</button>}</div><div className="phone-preview"><span>رفيق الصلاة</span></div></section></main>
}

function AboutPage({lang}:{lang:Lang}){return <main className="page"><h1>{lang==='ar'?'عن المشروع':'About the Project'}</h1><p>{lang==='ar'?'رفيق الصلاة مشروع صدقة جارية يهدف إلى تنظيم المداومة على الصلاة والذكر والقرآن.':'Rafiq Al-Salah is a sadaqah jariyah project supporting prayer, Quran, and remembrance.'}</p><p>{lang==='ar'?'الموقع والتطبيق مستقلان، ويقاسمان الهوية والمحتوى دون الاعتماد على حسابات أو خادم.':'The app and website are independent and share identity and content without accounts or a backend.'}</p></main>}
function PrivacyPage({lang}:{lang:Lang}){return <main className="page"><h1>{lang==='ar'?'سياسة الخصوصية':'Privacy Policy'}</h1><p>{lang==='ar'?'لا ينشئ الموقع حسابات ولا يرسل بياناتك الشخصية إلى خادم خاص. تحفظ الإعدادات والإعدادات والمفضلة في جهازك أو المتصفح.':'The website has no accounts and sends no personal data to a project server. Preferences and favorites are stored locally.'}</p><p>{lang==='ar'?'طلب تحديد الموقع يتم فقط بإذنك ويستخدم لحساب مواقيت الصلاة والقبلة.':'Location requests are explicit and used for prayer times and Qibla calculations.'}</p></main>}
function ContactPage({lang}:{lang:Lang}){return <main className="page"><h1>{lang==='ar'?'تواصل معنا':'Contact Us'}</h1><p>{lang==='ar'?'لإدخال تصحيح ديني أو مشكلة تقنية، افتح Issue في مستودع GitHub للمشروع.':'For a religious correction or technical issue, open an issue in the project repository.'}</p><a className="primary" href="https://github.com/mohamed12055/rafiq-al-salah" target="_blank" rel="noreferrer">GitHub</a></main>}

export default function App(){return <HashRouter><Shell/></HashRouter>}
