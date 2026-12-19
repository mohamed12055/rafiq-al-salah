import { useEffect, useMemo, useState } from 'react'
import { Geolocation } from '@capacitor/geolocation'
import { Preferences } from '@capacitor/preferences'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
  Qibla as calculateQibla,
} from 'adhan'
import './App.css'

type Screen = 'home' | 'quran' | 'adhkar' | 'duas' | 'tasbih' | 'qibla' | 'favorites' | 'settings'
type Dhikr = { id:string; category:string; categoryEn:string; text:string; count:number; source:string }
type Dua = { id:string; category:string; categoryEn:string; text:string; source:string; type:string }
type Surah = { number:number; name:string; englishName:string; revelationType:string; ayahs:{number:number; numberInSurah:number; text:string}[] }

const prayerNames = [
  ['الفجر','Fajr'], ['الشروق','Sunrise'], ['الظهر','Dhuhr'], ['العصر','Asr'],
  ['المغرب','Maghrib'], ['العشاء','Isha'],
] as const

function pad(value:number) { return String(value).padStart(2,'0') }
function todayKey() { const d=new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}` }

export default function App() {
  const [screen,setScreen] = useState<Screen>('home')
  const [lang,setLang] = useState<'ar'|'en'>('ar')
  const [dark,setDark] = useState(false)
  const [largeText,setLargeText] = useState(false)
  const [coordinates,setCoordinates] = useState<{latitude:number;longitude:number}|null>(null)
  const [city,setCity] = useState('الموقع الحالي')
  const [manualCoordinates,setManualCoordinates] = useState('')
  const [method,setMethod] = useState('MuslimWorldLeague')
  const [times,setTimes] = useState<Record<string,Date>|null>(null)
  const [now,setNow] = useState(new Date())
  const [prayerLog,setPrayerLog] = useState<Record<string,boolean>>({})
  const [dhikrData,setDhikrData] = useState<Dhikr[]>([])
  const [duas,setDuas] = useState<Dua[]>([])
  const [quran,setQuran] = useState<Surah[]>([])
  const [favorites,setFavorites] = useState<string[]>([])
  const [tasbih,setTasbih] = useState(0)
  const [tasbihGoal,setTasbihGoal] = useState(33)
  const [tasbihText,setTasbihText] = useState('سبحان الله')

  useEffect(() => {
    const timer=setInterval(()=>setNow(new Date()),1000)
    Promise.all([
      fetch('/data/adhkar.json').then(r=>r.json()),
      fetch('/data/duas.json').then(r=>r.json()),
      fetch('/data/quran-uthmani.json').then(r=>r.json()),
    ]).then(([dhikr,dua,quranPayload])=>{
      setDhikrData(dhikr); setDuas(dua)
      setQuran(quranPayload.data.surahs)
    }).catch(()=>{})
    ;(async()=>{
      const [log,coord,tas,theme,language,favs] = await Promise.all([
        Preferences.get({key:`prayers:${todayKey()}`}),
        Preferences.get({key:'coordinates'}),
        Preferences.get({key:'tasbih'}),
        Preferences.get({key:'theme'}),
        Preferences.get({key:'language'}),
        Preferences.get({key:'favorites'}),
      ])
      if(log.value) setPrayerLog(JSON.parse(log.value))
      if(coord.value){ const c=JSON.parse(coord.value); setCoordinates(c); setCity(c.city||'الموقع المحفوظ') }
      if(tas.value) setTasbih(Number(tas.value))
      if(theme.value==='dark') setDark(true)
      if(language.value==='en') setLang('en')
      if(favs.value) setFavorites(JSON.parse(favs.value))
    })()
    return ()=>clearInterval(timer)
  },[])

  useEffect(()=>{
    if(!coordinates) return
    try {
      const params = method==='MuslimWorldLeague'
        ? CalculationMethod.MuslimWorldLeague()
        : CalculationMethod.UmmAlQura()
      params.madhab=Madhab.Shafi
      const coords=new Coordinates(coordinates.latitude,coordinates.longitude)
      const prayerTimes=new PrayerTimes(coords,new Date(),params)
      setTimes({
        Fajr:prayerTimes.fajr,
        Sunrise:prayerTimes.sunrise,
        Dhuhr:prayerTimes.dhuhr,
        Asr:prayerTimes.asr,
        Maghrib:prayerTimes.maghrib,
        Isha:prayerTimes.isha,
      })
    } catch { setTimes(null) }
  },[coordinates,method,now.getHours(),now.getMinutes()])

  const completedCount=Object.values(prayerLog).filter(Boolean).length
  const currentDay=useMemo(()=>{
    const greg=new Intl.DateTimeFormat(lang==='ar'?'ar-EG':'en-US',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now)
    const hijri=new Intl.DateTimeFormat(lang==='ar'?'ar-SA-u-ca-islamic':'en-US-u-ca-islamic',{day:'numeric',month:'long',year:'numeric'}).format(now)
    return {greg,hijri}
  },[now,lang])

  async function locate() {
    try {
      await Geolocation.requestPermissions()
      const position=await Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:15000})
      const coords={latitude:position.coords.latitude,longitude:position.coords.longitude,city:lang==='ar'?'الموقع المحدد عبر GPS':'GPS location'}
      setCoordinates(coords); setCity(coords.city)
      await Preferences.set({key:'coordinates',value:JSON.stringify(coords)})
    } catch {
      alert(lang==='ar'?'تعذر تحديد الموقع. يمكنك إدخال الإحداثيات يدويًا.':'Location is unavailable. Enter coordinates manually.')
    }
  }

  function setManualLocation() {
    const [latitude,longitude]=manualCoordinates.split(',').map(v=>Number(v.trim()))
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180){
      alert(lang==='ar'?'أدخل الإحداثيات بصيغة: خط العرض، خط الطول':'Use: latitude, longitude')
      return
    }
    const c={latitude,longitude,city:lang==='ar'?'الموقع اليدوي':'Manual location'}
    setCoordinates(c); setCity(c.city)
    Preferences.set({key:'coordinates',value:JSON.stringify(c)})
  }

  async function togglePrayer(name:string) {
    const key=name
    const next={...prayerLog,[key]:!prayerLog[key]}
    setPrayerLog(next)
    await Preferences.set({key:`prayers:${todayKey()}`,value:JSON.stringify(next)})
  }

  async function schedulePrayerAlerts() {
    if(!times) return
    const permission=await LocalNotifications.requestPermissions()
    if(permission.display!='granted') return
    const items=prayerNames.slice(0,1).concat(prayerNames.slice(2)).map(([ar,en],index)=>{
      const date=times[en] || new Date()
      return {id:index+1,title:lang==='ar'?`حان وقت ${ar}`:`Time for ${en}`,body:'رفيق الصلاة',schedule:{at:date},channelId:'prayer'}
    }).filter(item=>item.schedule.at>new Date())
    await LocalNotifications.createChannel({id:'prayer',name:'Prayer times',description:'Local prayer-time reminders',importance:5,visibility:1})
    await LocalNotifications.schedule({notifications:items})
  }

  async function toggleFavorite(id:string) {
    const next=favorites.includes(id)?favorites.filter(v=>v!==id):[...favorites,id]
    setFavorites(next); await Preferences.set({key:'favorites',value:JSON.stringify(next)})
  }

  function nextPrayer() {
    if(!times) return null
    const keys=['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha']
    for(const key of keys){
      if(times[key]>now) return {key,date:times[key]}
    }
    return null
  }

  async function incrementTasbih() {
    const next=tasbih+1
    setTasbih(next); await Preferences.set({key:'tasbih',value:String(next)})
    await Haptics.impact({style:ImpactStyle.Light})
  }

  function navigation() {
    const items:[Screen,string,string][]=[
      ['home','⌂','الرئيسية'],['quran','﴾','القرآن'],['adhkar','ذ','الأذكار'],['duas','دع','الأدعية'],
      ['tasbih','سب','السبحة'],['qibla','قب','القبلة'],['favorites','★','المفضلة'],['settings','⚙','الإعدادات'],
    ]
    return <nav className="app-nav">{items.map(([id,icon,label])=>
      <button key={id} className={screen===id?'active':''} onClick={()=>setScreen(id)}><span>{icon}</span><small>{label}</small></button>
    )}</nav>
  }

  function Home() {
    const upcoming=nextPrayer()
    const remaining=upcoming?Math.max(0,Math.floor((upcoming.date.getTime()-now.getTime())/1000)):0
    const hh=pad(Math.floor(remaining/3600)), mm=pad(Math.floor((remaining%3600)/60)), ss=pad(remaining%60)
    return <main className="screen">
      <header className="topbar"><div><small>{lang==='ar'?currentDay.hijri:currentDay.hijri}</small><strong>{lang==='ar'?currentDay.greg:currentDay.greg}</strong></div><button onClick={()=>setDark(v=>!v)}>{dark?'☀':'☾'}</button></header>
      <section className="hero-card">
        <div><small>{lang==='ar'?`المدينة: ${city}`:`City: ${city}`}</small><h1>{upcoming?(lang==='ar'?prayerNames[(['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'] as const).indexOf(upcoming.key as never)]?.[0]||upcoming.key:upcoming.key):'—'}</h1></div>
        <div className="countdown" dir="ltr">{hh}:{mm}:{ss}</div>
      </section>
      <section className="progress-card"><div><strong>{completedCount}/5</strong><small>{lang==='ar'?'صلوات اليوم':'Daily prayers'}</small></div><div className="progress"><span style={{width:`${completedCount/5*100}%`}} /></div></section>
      <section className="prayer-list">{prayerNames.filter((_,i)=>i!==1).map(([ar,en])=>{
        const date=times?.[en]
        return <button className={prayerLog[ar]?'done':''} key={ar} onClick={()=>togglePrayer(ar)}>
          <span>{ar}</span><time dir="ltr">{date?date.toLocaleTimeString(lang==='ar'?'ar-EG':'en-US',{hour:'2-digit',minute:'2-digit'}):'—'}</time><b>{prayerLog[ar]?'✓':'○'}</b>
        </button>
      })}</section>
      <section className="quick-grid">
        {([['quran','القرآن'],['adhkar','الأذكار'],['duas','الأدعية'],['tasbih','السبحة'],['qibla','القبلة']] as [Screen,string][]).map(([id,label])=>
          <button key={id} onClick={()=>setScreen(id)}>{label}</button>)}
      </section>
      <blockquote className="verse">﴿ وَأَقِمِ الصَّلاةَ إِنَّ الصَّلاةَ تَنْهَى عَنِ الْفَحْشَاءِ وَالْمُنْكَرِ ﴾<small>العنكبوت • 45</small></blockquote>
    </main>
  }

  function Quran() {
    const [selected,setSelected]=useState(1)
    const [search,setSearch]=useState('')
    const [font,setFont]=useState(22)
    const surah=quran.find(s=>s.number===selected)
    const ayahs=surah?.ayahs.filter(a=>!search||a.text.includes(search))||[]
    return <main className="screen"><header className="page-title"><h1>القرآن الكريم</h1><label><span>حجم الخط</span><input type="range" min="18" max="32" value={font} onChange={e=>setFont(Number(e.target.value))}/></label></header>
      <div className="toolbar"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في آيات السورة"/></div>
      <div className="surah-layout"><aside>{quran.map(s=> <button className={selected===s.number?'active':''} key={s.number} onClick={()=>setSelected(s.number)}><b>{s.number}</b><span>{s.name}</span></button>)}</aside>
      <article className="quran-reader" style={{fontSize:font}}>{surah?<><h2>{surah.name}</h2>{ayahs.map(a=><p key={a.number}><span>{a.text}</span><button onClick={()=>toggleFavorite(`quran:${surah.number}:${a.numberInSurah}`)} aria-label="مفضلة">{favorites.includes(`quran:${surah.number}:${a.numberInSurah}`)?'★':'☆'} <b>{a.numberInSurah}</b></button></p>)}</>:<p>جارٍ تحميل نص القرآن…</p>}</article></div>
    </main>
  }

  function Adhkar() {
    const [category,setCategory]=useState('الصباح')
    const [counts,setCounts]=useState<Record<string,number>>({})
    const categories=[...new Set(dhikrData.map(d=>d.category))]
    return <main className="screen"><header className="page-title"><h1>الأذكار</h1></header><div className="tabs">{categories.map(c=><button className={category===c?'active':''} key={c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
      <div className="cards">{dhikrData.filter(d=>d.category===category).map(d=>{
        const remaining=counts[d.id+d.text]??d.count
        return <article className="dhikr" key={d.id+d.text}><p>{d.text}</p><small>المصدر: {d.source}</small><div><button onClick={async()=>{const next=Math.max(0,remaining-1);setCounts(v=>({...v,[d.id+d.text]:next}));await Haptics.impact({style:ImpactStyle.Light})}} disabled={remaining===0}>{remaining===0?'تم':remaining}</button><button onClick={()=>toggleFavorite(`dhikr:${d.text}`)}>{favorites.includes(`dhikr:${d.text}`)?'★':'☆'}</button><button onClick={()=>setCounts(v=>({...v,[d.id+d.text]:d.count}))}>إعادة</button></div></article>
      })}</div>
    </main>
  }

  function Duas() {
    const [search,setSearch]=useState('')
    return <main className="screen"><header className="page-title"><h1>الأدعية</h1></header><input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في الأدعية"/>
      <div className="cards">{duas.filter(d=>d.text.includes(search)||d.category.includes(search)).map(d=><article className="dhikr" key={d.id}><p>{d.text}</p><small>{d.category} • {d.source}</small><div><button onClick={()=>toggleFavorite(`dua:${d.id}`)}>{favorites.includes(`dua:${d.id}`)?'★':'☆'}</button><button onClick={()=>navigator.clipboard.writeText(d.text)}>نسخ</button></div></article>)}</div>
    </main>
  }

  function Tasbih() {
    return <main className="screen"><header className="page-title"><h1>السبحة الإلكترونية</h1></header><section className="tasbih"><select value={tasbihText} onChange={e=>setTasbihText(e.target.value)}><option>سبحان الله</option><option>الحمد لله</option><option>الله أكبر</option><option>لا إله إلا الله</option></select><button className="counter" onClick={incrementTasbih}><strong>{tasbih}</strong><span>{tasbihText}</span></button><div><label>الهدف <input type="number" min="1" value={tasbihGoal} onChange={e=>setTasbihGoal(Number(e.target.value))}/></label><button onClick={async()=>{setTasbih(0);await Preferences.set({key:'tasbih',value:'0'})}}>تصفير</button></div></section></main>
  }

  function Qibla() {
    const [heading,setHeading]=useState<number|null>(null)
    const [supported,setSupported]=useState<boolean|null>(null)
    const angle=coordinates?calculateQibla(new Coordinates(coordinates.latitude,coordinates.longitude)):null
    useEffect(()=>{
      const handler=(event:DeviceOrientationEvent&{webkitCompassHeading?:number})=>{
        if(typeof event.webkitCompassHeading==='number') setHeading(event.webkitCompassHeading)
        else if(typeof event.alpha==='number') setHeading(360-event.alpha)
      }
      if(!('DeviceOrientationEvent' in window)){setSupported(false);return}
      setSupported(true); window.addEventListener('deviceorientation',handler as EventListener)
      return ()=>window.removeEventListener('deviceorientation',handler as EventListener)
    },[])
    return <main className="screen"><header className="page-title"><h1>اتجاه القبلة</h1></header>{!coordinates?<p className="notice">حدد موقعك أولًا من الإعدادات أو القائمة الرئيسية.</p>:supported===false?<p className="notice">هذا الجهاز أو المتصفح لا يوفر حساسات بوصلة موثوقة؛ لا يمكن عرض اتجاه وهمي.</p>:<section className="compass"><div className="dial" style={{transform:`rotate(${heading===null||angle===null?0:angle-heading}deg)`}}><span>الكعبة</span></div><p>زاوية القبلة: {angle===null?'—':angle.toFixed(1)}°</p><small>بوصلة تقريبية — يجب المعايرة بعيدًا عن الأجهزة المعدنية.</small></section>}</main>
  }

  function Favorites() {
    return <main className="screen"><header className="page-title"><h1>المفضلة</h1></header>{favorites.length===0?<p className="notice">لا توجد عناصر مفضلة بعد.</p>:<div className="cards">{favorites.map(id=>{const quranMatch=id.startsWith('quran:');const dhikrMatch=id.startsWith('dhikr:');const duaMatch=id.startsWith('dua:');let text=id; if(dhikrMatch)text=id.replace('dhikr:',''); if(duaMatch)text=duas.find(d=>id===`dua:${d.id}`)?.text||id;if(quranMatch)text='آية قرآنية محفوطة';return <article className="dhikr" key={id}><p>{text}</p><button onClick={()=>toggleFavorite(id)}>إزالة</button></article>})}</div>}</main>
  }

  function Settings() {
    return <main className="screen"><header className="page-title"><h1>الإعدادات</h1></header><div className="settings">
      <button onClick={()=>{const next=!dark;setDark(next);Preferences.set({key:'theme',value:next?'dark':'light'})}}>الوضع {dark?'النهاري':'الليلي'}</button>
      <button onClick={()=>{const next=lang==='ar'?'en':'ar';setLang(next);Preferences.set({key:'language',value:next})}}>اللغة: {lang==='ar'?'English':'العربية'}</button>
      <button onClick={()=>setLargeText(v=>!v)}>حجم النص {largeText?'كبير':'افتراضي'}</button>
      <label>طريقة الحساب<select value={method} onChange={e=>setMethod(e.target.value)}><option value="MuslimWorldLeague">رابطة العالم الإسلامي</option><option value="UmmAlQura">أم القرى</option></select></label>
      <button onClick={locate}>تحديد الموقع عبر GPS</button>
      <label>إحداثيات يدويًا<input value={manualCoordinates} onChange={e=>setManualCoordinates(e.target.value)} placeholder="30.0444,31.2357"/></label>
      <button onClick={setManualLocation}>حفظ الإحداثيات</button>
      <button onClick={schedulePrayerAlerts}>جدولة إشعارات الصلوات المحلية</button>
      <button className="danger" onClick={async()=>{await Preferences.clear();setPrayerLog({});setTasbih(0);setFavorites([]);alert('تم مسح البيانات المحلية.')}}>إعادة ضبط البيانات المحلية</button>
    </div></main>
  }

  const current = screen==='home'?<Home/>:screen==='quran'?<Quran/>:screen==='adhkar'?<Adhkar/>:screen==='duas'?<Duas/>:screen==='tasbih'?<Tasbih/>:screen==='qibla'?<Qibla/>:screen==='favorites'?<Favorites/>:<Settings/>
  return <div className={`${dark?'dark':''} ${largeText?'large':''}`} dir={lang==='ar'?'rtl':'ltr'}>{current}{navigation()}</div>
}
