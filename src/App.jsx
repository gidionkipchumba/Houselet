import {useEffect,useState} from "react";
import {Link,NavLink,Navigate,Route,Routes,useLocation,useNavigate,useParams,useSearchParams} from "react-router-dom";
import {AREAS,LISTINGS} from "./data.js";
import {ClientReviews,CommonQuestions,ProductShowcase,WhyHouselets} from "./HomeSections.jsx";

const WEBHOOK_URL=import.meta.env.VITE_WEBHOOK_URL||"";
const WEBHOOK_SECRET=import.meta.env.VITE_WEBHOOK_SECRET||"";
const SHEET=import.meta.env.VITE_SHEET_CSV_URL||"";
const MAKE_COOLDOWN_KEY="hl-make-last-success";
const MAKE_COOLDOWN_MS=30_000;
let lastMakeSuccessAt=0;
const kes=n=>"KES "+Number(n||0).toLocaleString("en-KE");
const PROPERTY_TYPES=[
  {id:"bedsitter",label:"Bedsitters",pattern:/\bbed[\s-]?sitter\b/},
  {id:"single-room",label:"Single rooms",pattern:/\bsingle\s+rooms?\b/},
  {id:"double-room",label:"Double rooms",pattern:/\bdouble\s+rooms?\b/},
  {id:"hotel-room",label:"Hotel rooms",pattern:/\bhotel\s+rooms?\b/},
  {id:"studio",label:"Studios",pattern:/\bstudios?\b/},
  {id:"one-bedroom",label:"1-bedroom",pattern:/\b(?:1|one)[\s-]?(?:bedroom|bed)\b/},
  {id:"apartment",label:"Apartments",pattern:/\b(?:apartments?|flats?)\b/},
  {id:"house",label:"Houses",pattern:/\bhouses?\b/},
  {id:"other",label:"Other rooms",pattern:/\brooms?\b/},
];
const getPropertyType=listing=>{
  const text=`${listing.type||""} ${listing.n||""}`.toLowerCase().replace(/[_-]/g," ");
  return PROPERTY_TYPES.find(type=>type.pattern.test(text))?.id||"other";
};
const HERO_PHOTOS=[
  {src:"/images/hero/hero-bedsitter.jpg",alt:"Bedsitter with a bed, kitchenette and window",kind:"listing"},
  {src:"/images/hero/hero-platform.jpg",alt:"Houselets home search shown on a laptop and smartphone",tag:"HOUSELETS ON WEB & MOBILE",title:"Browse homes from any device",note:"Open the site on your phone or computer to get started."},
  {src:"/images/hero/hero-bedroom.jpg",alt:"Bright bedroom with a double bed and natural light",tag:"BEDROOM INSPIRATION",title:"Explore rooms that fit your needs",note:"Check the photos, rent and move-in costs before arranging a visit."},
  {src:"/images/hero/hero-cottage.jpg",alt:"Cottage exterior with warm lights at dusk",tag:"HOUSES & COTTAGES",title:"Find a place to call home",note:"Browse rooms, apartments and houses with clear details."},
];
const useLS=(k,d)=>{const [v,s]=useState(()=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}});useEffect(()=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}},[v,k]);return [v,s]};
const APPLY_KEY="hl-applications";
const makeTicket=()=>{const a="ABCDEFGHJKMNPQRSTUVWXYZ23456789",b=crypto.getRandomValues(new Uint8Array(6));return "HL-"+Array.from(b,v=>a[v%a.length]).join("")};
const readApplied=()=>{try{return JSON.parse(localStorage.getItem(APPLY_KEY))||{}}catch{return {}}};
const saveApplied=(phone,ticket)=>{try{const m=readApplied();m[phone]=ticket;localStorage.setItem(APPLY_KEY,JSON.stringify(m))}catch{}};
const isEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const stripHtml=value=>String(value??"").replace(/<[^>]*>/g,"").trim();
const parseKesAmount=value=>{
  if(typeof value==="number")return Number.isFinite(value)&&value>=0?value:null;
  const match=String(value??"").trim().match(/^(?:KES\s*)?([\d,]+(?:\.\d{1,2})?)$/i);
  if(!match)return null;
  const amount=Number(match[1].replace(/,/g,""));
  return Number.isFinite(amount)&&amount>=0?amount:null;
};
const listedCost=value=>{
  if(value===null||value===undefined||String(value).trim()==="")return "";
  const amount=parseKesAmount(value);
  return amount===null?String(value):kes(amount);
};
const availabilityLabel=listing=>{
  if(listing.example)return "Availability not confirmed";
  const checkedAt=listing.availabilityCheckedAt;
  if(!checkedAt)return "Availability not recently confirmed";
  const checkedDate=new Date(checkedAt);
  if(Number.isNaN(checkedDate.getTime())||checkedDate.getTime()>Date.now())return "Availability check date needs review";
  const dateLabel=checkedDate.toLocaleDateString("en-KE",{day:"numeric",month:"short",year:"numeric"});
  return Date.now()-checkedDate.getTime()<=7*24*60*60*1000
    ?`Availability confirmed ${dateLabel}`
    :`Last availability check ${dateLabel}`;
};
const upfrontCosts=listing=>{
  const rent=parseKesAmount(listing.p);
  const deposit=parseKesAmount(listing.deposit);
  const fees=parseKesAmount(listing.otherFees);
  return {
    rent,
    deposit,
    fees,
    knownTotal:rent!==null&&deposit!==null?rent+deposit+(fees||0):null,
    feeNotListed:!listing.otherFees||String(listing.otherFees).trim()==="",
  };
};
function formatKenyanPhone(value){
  let digits=stripHtml(value).replace(/\D/g,"");
  if(digits.startsWith("254"))digits=`0${digits.slice(3)}`;
  if(!/^0[17]\d{8}$/.test(digits))return "";
  return `${digits.slice(0,4)} ${digits.slice(4,7)} ${digits.slice(7)}`;
}
async function sendToMake(type,data){
  if(!["viewing_request","listing_report","quick_request","new_room"].includes(type))return {ok:false,error:"Unsupported request type."};
  if(!WEBHOOK_URL)return {ok:false,error:"Demo mode: nothing was sent."};
  if(!WEBHOOK_SECRET)return {ok:false,error:"Webhook secret is not configured. Nothing was sent."};
  if(stripHtml(data.honeypot))return {ok:false,error:"Submission blocked by the spam check."};

  const name=stripHtml(data.name);
  const phone=formatKenyanPhone(data.phone);
  const message=stripHtml(data.message);
  const listingTitle=stripHtml(data.listingTitle);
  const area=stripHtml(data.area);
  const rent=Number(data.rent);
  if(name.split(" ").filter(Boolean).length<2)return {ok:false,error:"Enter your first and second name."};
  if(!phone)return {ok:false,error:"Enter a valid Kenyan mobile number, e.g. 0712 345 678."};
  const email=stripHtml(data.email).toLowerCase();
  const budget=Number(String(data.budget??"").replace(/[,\s]/g,""));
  const isApplication=type==="viewing_request"||type==="quick_request";
  if(isApplication&&!isEmail(email))return {ok:false,error:"Enter a valid email address. We send your ticket number there."};
  if(isApplication&&!(budget>0))return {ok:false,error:"Enter your monthly budget in KES."};
  if(type==="quick_request"&&!area)return {ok:false,error:"Enter the area you prefer."};
  if(message.length>500)return {ok:false,error:"Keep your message to 500 characters or fewer."};
  if((type==="viewing_request"||type==="listing_report")&&(!stripHtml(data.listingId)||!listingTitle||!area||!Number.isFinite(rent)||rent<0)){
    return {ok:false,error:"Listing details are incomplete. Please reload the listing and try again."};
  }
  if(type==="new_room"&&(!listingTitle||!area||!Number.isFinite(rent)||rent<=0)){
    return {ok:false,error:"Fill in the room title, area and monthly rent."};
  }

  const phoneKey=phone.replace(/\D/g,"");
  if(isApplication){const known=readApplied()[phoneKey];if(known)return {ok:true,duplicate:true,ticket:known};}
  const ticket=isApplication?makeTicket():"";
  const now=Date.now();
  let storedLastSubmit=0;
  try{storedLastSubmit=Number(localStorage.getItem(MAKE_COOLDOWN_KEY))||0}
  catch(storageError){console.warn("Could not read the Make submission cooldown from storage.",storageError)}
  const lastSubmit=Math.max(lastMakeSuccessAt,storedLastSubmit);
  const wait=MAKE_COOLDOWN_MS-(now-lastSubmit);
  if(wait>0)return {ok:false,error:`Please wait ${Math.ceil(wait/1000)} seconds before sending another request.`};

  const payload={
    type,
    listingId:stripHtml(data.listingId),
    listingTitle,
    area,
    rent:Number.isFinite(rent)?rent:null,
    budget:isApplication?budget:stripHtml(data.budget).slice(0,20),
    email,
    ticket,
    name,
    phone,
    preferredDate:stripHtml(data.preferredDate),
    preferredTime:stripHtml(data.preferredTime),
    message,
    submittedAt:new Date(now).toISOString(),
    pageUrl:window.location.href,
    secret:WEBHOOK_SECRET,
  };
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),10_000);
  try{
    const response=await fetch(WEBHOOK_URL,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),
      signal:controller.signal,
    });
    if(response.status!==200)return {ok:false,error:`Make returned HTTP ${response.status}. Your details are still here; please try again.`};
    let reply=null;try{reply=await response.json()}catch{}
    lastMakeSuccessAt=Date.now();
    try{localStorage.setItem(MAKE_COOLDOWN_KEY,String(lastMakeSuccessAt))}
    catch(storageError){console.warn("Could not persist the Make submission cooldown.",storageError)}
    const finalTicket=isApplication?stripHtml(reply?.ticket||ticket).slice(0,20):"";
    if(isApplication)saveApplied(phoneKey,finalTicket);
    return {ok:true,duplicate:isApplication&&reply?.status==="duplicate",ticket:finalTicket};
  }catch(requestError){
    console.error("Make webhook request failed.",requestError);
    return {ok:false,error:requestError.name==="AbortError"
      ?"The request timed out after 10 seconds. Your details are still here; please try again."
      :"Could not reach Make. Check your connection and try again."};
  }finally{
    window.clearTimeout(timeout);
  }
}
const localRoomPhoto=path=>{
  const normalized=path.trim().replace(/^\/rooms\//,"/images/rooms/");
  return /^\/images\/rooms\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(normalized)?normalized:"";
};
const shuffleListingIds=listings=>{
  const ids=listings.map(listing=>listing.id);
  for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  return ids;
};

async function hash(s){
  try{const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("hl"+s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
  catch{return btoa(s)}
}

function parseCsv(t){
  const r=[];let w=[],c="",q=false;
  for(let i=0;i<t.length;i++){const h=t[i];
    if(q){if(h=='"'&&t[i+1]=='"'){c+='"';i++}else if(h=='"')q=false;else c+=h}
    else if(h=='"')q=true;else if(h==','){w.push(c);c=""}else if(h=='\n'){w.push(c);r.push(w);w=[];c=""}else if(h!='\r')c+=h
  }
  w.push(c);r.push(w);return r;
}

const Field=({label,...props})=><label>{label}<input className="in" {...props}/></label>;
const Honey=props=><input tabIndex={-1} autoComplete="off" aria-hidden="true" style={{position:"absolute",left:-9999}} {...props}/>;

function Card({x,saved,toggle}) {
  const isSaved=saved.includes(x.id);
  const badge=x.v?`Verified ${x.v}`:x.example?"Example":"Not verified";
  const photo=x.images?.[0]||x.img;
  const costs=upfrontCosts(x);
  return <article className="card">
    <Link className="card-link" to={`/room/${x.id}`} aria-label={`View ${x.n}`}>
      <div className="ph">{photo?<img src={photo} alt={x.n} loading="lazy" decoding="async"/>:<span aria-hidden="true">{x.e}</span>}<span className={"badge "+(x.v?"verified":"unverified")}>{badge}</span></div>
    </Link>
    <button className={"heart"+(isSaved?" saved":"")} aria-label={isSaved?"Remove saved room":"Save room"} onClick={()=>toggle(x.id)}>{isSaved?"♥":"♡"}</button>
    <Link className="cb" to={`/room/${x.id}`}>
      <div className="nm">{x.n}</div><div className="lc">⌖ {x.a}</div>
      <div className="pr">{kes(x.p)} <small>/ month</small></div>
      <div className="trust-line">{badge}</div>
      <div className="availability-line">{availabilityLabel(x)}</div>
      {costs.knownTotal!==null&&<div className="card-upfront">Rent + deposit: {kes(costs.knownTotal)}</div>}
    </Link>
  </article>
}

function HeroPreview({listing}){
  const [activePhoto,setActivePhoto]=useState(0);
  const [imageAvailable,setImageAvailable]=useState(true);
  useEffect(()=>{
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer;
    const updateRotation=()=>{
      window.clearInterval(timer);
      if(!motion.matches){
        timer=window.setInterval(()=>{
          setImageAvailable(true);
          setActivePhoto(index=>(index+1)%HERO_PHOTOS.length);
        },5000);
      }
    };
    updateRotation();
    motion.addEventListener?.("change",updateRotation);
    return ()=>{
      window.clearInterval(timer);
      motion.removeEventListener?.("change",updateRotation);
    };
  },[]);
  const photo=HERO_PHOTOS[activePhoto];
  const isListingPhoto=photo.kind==="listing";
  const badge=isListingPhoto&&listing.v?`Verified ${listing.v}`:"";
  const propertyType=listing.n.toLowerCase().includes("bedsitter")?"BEDSITTER":"STUDENT ROOM";
  return <article className="hero-preview">
    <div className="hero-preview-image">
      {imageAvailable&&<img key={photo.src} className="hero-preview-photo" src={photo.src} alt={photo.alt} fetchpriority="high" decoding="async" onError={()=>setImageAvailable(false)}/>}
      {!imageAvailable&&<div className="hero-photo-fallback"><span>Room photo</span></div>}
      {badge&&<span className="hero-preview-badge verified">{badge}</span>}
    </div>
    <div className="hero-preview-details" key={photo.src}>
      <span className="hero-preview-tag">{isListingPhoto?`${propertyType} · ${listing.a.toUpperCase()}`:photo.tag}</span>
      <h2>{isListingPhoto?"Find bedsitter, single room near you":photo.title}</h2>
      {isListingPhoto
        ?<div className="hero-preview-price"><strong>{kes(listing.p)}</strong><span>per month</span></div>
        :<p className="hero-preview-note">{photo.note}</p>}
    </div>
  </article>
}

function PageTitle({eyebrow,title,copy}) {
  return <div className="page-title">{eyebrow&&<span>{eyebrow}</span>}<h1>{title}</h1>{copy&&<p>{copy}</p>}</div>
}

export default function App(){
  const [L,setL]=useState(()=>LISTINGS.map(x=>({...x,example:true,v:""}))),[saved,setSaved]=useLS("hl-saved",[]),[reqs,setReqs]=useLS("hl-reqs",[]),[users,setUsers]=useLS("hl-users",{}),[user,setUser]=useLS("hl-user",null),[msg,setMsg]=useState("");
  const [theme,setTheme]=useState(()=>{try{return localStorage.getItem("hl-theme")}catch{return null}});
  const [authIntent,setAuthIntent]=useState(null),[authForm,setAuthForm]=useState({n:"",p:"",k:"",usePass:false,savePass:false});
  const location=useLocation();
  const navigate=useNavigate();

  useEffect(()=>{
    window.scrollTo(0,0);
    let title="Houselets | Student rooms in Kisii";
    let description="Find rooms and bedsitters near Kisii University and Kisii National Polytechnic.";
    if(location.pathname.startsWith("/room/")){
      const listing=L.find(x=>`/room/${x.id}`===location.pathname);
      if(listing){title=`${listing.n} in ${listing.a} | Houselets`;description=`${kes(listing.p)} per month. ${listing.distance||`Room in ${listing.a}, Kisii.`}`;}
    }else if(location.pathname.startsWith("/rooms/")){
      const area=AREAS.find(x=>`/rooms/${x.slug}`===location.pathname);
      if(area){title=`Rooms in ${area.name} | Houselets`;description=`Affordable rooms in ${area.name}, near ${area.campus}.`;}
    }else if(location.pathname==="/explore"){title="Explore rooms in Kisii | Houselets";}
    else if(location.pathname==="/post"){title="Post a room | Houselets";}
    else if(location.pathname==="/landlords"){title="For landlords | Houselets";}
    else if(location.pathname==="/about"){title="About Houselets | Student rooms in Kisii";}
    else if(location.pathname==="/safety"){title="Safety guide | Houselets";}
    else if(location.pathname==="/terms"){title="Terms | Houselets";}
    document.title=title;
    let meta=document.querySelector('meta[name="description"]');
    if(meta)meta.setAttribute("content",description);
  },[location.pathname,L]);
  useEffect(()=>{
    if(theme)document.documentElement.dataset.theme=theme;
    else delete document.documentElement.dataset.theme;
  },[theme]);
  useEffect(()=>{
    if(!SHEET)return;
    (async()=>{try{
      const t=await(await fetch(SHEET)).text();
      const [h,...rows]=parseCsv(t).filter(r=>r.length>1);
      const k=h.map(x=>x.trim().toLowerCase());
      const g=(r,n)=>(r[k.indexOf(n)]||"").trim();
      const n=rows.filter(r=>g(r,"status").toLowerCase()==="available").map((r,i)=>{
        const photos=g(r,"photos").split(";").map(localRoomPhoto).filter(Boolean);
        const photo=localRoomPhoto(g(r,"photo"));
        return {
        id:+g(r,"id")||i+1,n:g(r,"name"),a:g(r,"area"),p:+g(r,"rent")||0,type:g(r,"type"),
        deposit:g(r,"deposit")||"",e:g(r,"emoji")||"🏠",
        am:g(r,"amenities").split(";").map(s=>s.trim()).filter(Boolean),
        v:g(r,"verified"),example:false,img:photo||photos[0]||"",images:photos.length?photos:photo?[photo]:[],
        d:g(r,"description"),water:g(r,"water")||"Confirm",power:g(r,"power")||"Confirm",
        distance:g(r,"distance")||"",otherFees:g(r,"move_in_fees")||"",
        availabilityCheckedAt:g(r,"availability_checked_at")||""
      }});
      if(n.length)setL(n);
    }catch{}})
  },[]);

  const toast=t=>{setMsg(t);clearTimeout(window._houseletsToast);window._houseletsToast=setTimeout(()=>setMsg(""),2200)};
  const requireProfile=(action,title="Continue to Houselets")=>{
    if(user){action(user);return}
    setAuthForm({n:"",p:"",k:"",usePass:false,savePass:false});
    setAuthIntent({action,title});
  };
  const toggle=id=>requireProfile(()=>{const on=saved.includes(id);setSaved(on?saved.filter(v=>v!==id):[...saved,id]);toast(on?"Removed from saved":"Saved for later")},"Save this room");
  const [ticket,setTicket]=useState(null);
  async function submitForm(type,data,ok){const result=await sendToMake(type,data);if(!result.ok){toast(result.error);return false}if(result.ticket)setTicket({id:result.ticket,duplicate:result.duplicate});else toast(ok);return true}
  const cardP={saved,toggle};
  const tabs=[["/","⌂","Home"],["/explore","⌕","Explore"],["/saved","♡","Saved"],["/post","＋","Post"],["/me","◉","Me"]];
  const switchTheme=()=>{const next=document.documentElement.dataset.theme==="dark"?"light":"dark";setTheme(next);try{localStorage.setItem("hl-theme",next)}catch{}};
  const submitIntent=async()=>{
    const phone=authForm.p.replace(/\s/g,"");
    if(authForm.usePass){
      if(!/^\d{4}$/.test(authForm.k)){toast("Enter your 4-digit pass");return}
      const account=users[phone],pinHash=await hash(phone+authForm.k);
      if(!account||account.h!==pinHash){toast("Phone or pass not recognised");return}
      const profile={n:account.n,p:phone};setUser(profile);setAuthIntent(null);authIntent.action(profile);return;
    }
    if(!authForm.n.trim()||phone.length<9){toast("Enter your name and phone number");return}
    const profile={n:authForm.n.trim().slice(0,40),p:phone};
    if(authForm.savePass){
      if(!/^\d{4}$/.test(authForm.k)){toast("Choose a 4-digit pass");return}
      if(users[phone]){toast("A profile already exists for this phone. Use its pass.");return}
      setUsers({...users,[phone]:{n:profile.n,h:await hash(phone+authForm.k)}});
    }
    setUser(profile);setAuthIntent(null);authIntent.action(profile);
  };

  return <>
    <div className="app">
      <header className="site-header">
        <div className="top">
          <Link className="brand" to="/" aria-label="Houselet home"><img className="brand-logo" src="/images/houselets-mark.png" alt=""/><b>Houselet</b></Link>
          <div className="sp"/>
          <button className="ib" aria-label="Switch theme" onClick={switchTheme}>◐</button>
          <Link className="profile" to="/me" aria-label={user?`Profile for ${user.n}`:"Open profile"}>{user?.n?.[0]?.toUpperCase()||"👤"}</Link>
        </div>
        <nav className="site-nav" aria-label="Primary">
          {tabs.map(([p,i,l])=><NavLink key={p} to={p} end={p==="/"} className={({isActive})=>isActive?"on":""}><i>{i}</i>{l}</NavLink>)}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home L={L} reqs={reqs} setReqs={setReqs} submitForm={submitForm} cardP={cardP} requireProfile={requireProfile} navigate={navigate}/>}/>
          <Route path="/explore" element={<Explore L={L} cardP={cardP}/>}/>
          <Route path="/rooms/:slug" element={<AreaPage L={L} cardP={cardP}/>}/>
          <Route path="/room/:id" element={<Detail L={L} user={user} reqs={reqs} setReqs={setReqs} sendToMake={sendToMake} showTicket={setTicket} toast={toast} requireProfile={requireProfile}/>}/>
          <Route path="/saved" element={user?<><PageTitle eyebrow="Your shortlist" title="Saved rooms"/><div className="grid">{L.filter(x=>saved.includes(x.id)).map(x=><Card key={x.id} x={x} {...cardP}/>)}</div>{!saved.length&&<div className="empty">No saved rooms yet. Browse rooms and tap the heart to save one.</div>}</>:<Navigate to="/me" replace/>}/>
          <Route path="/post" element={<Post submitForm={submitForm} toast={toast}/>}/>
          <Route path="/landlords" element={<Landlords/>}/>
          <Route path="/about" element={<AboutPage/>}/>
          <Route path="/safety" element={<SafetyPage/>}/>
          <Route path="/privacy" element={<Legal/>}/>
          <Route path="/terms" element={<TermsPage/>}/>
          <Route path="/data-deletion" element={<DataDeletionPage/>}/>
          <Route path="/contact" element={<ContactPage/>}/>
          <Route path="/me" element={<Me user={user} setUser={setUser} users={users} setUsers={setUsers} saved={saved} reqs={reqs} setSaved={setSaved} setReqs={setReqs} toast={toast}/>}/>
          <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
      </main>
      <SiteFooter/>
    </div>
    {authIntent&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthIntent(null)}}><section className="intent-modal" role="dialog" aria-modal="true" aria-labelledby="intent-title">
      <button className="modal-close" aria-label="Close" onClick={()=>setAuthIntent(null)}>×</button>
      <span className="eyebrow">One quick step</span><h2 id="intent-title">{authIntent.title}</h2>
      <p className="modal-copy">Browsing stays open. Add your name and phone to continue; make an optional 4-digit pass to return on this device.</p>
      <div className="seg"><button className={!authForm.usePass?"on":""} onClick={()=>setAuthForm({...authForm,usePass:false})}>Continue</button><button className={authForm.usePass?"on":""} onClick={()=>setAuthForm({...authForm,usePass:true,savePass:false})}>Use my pass</button></div>
      <Field label="Phone number" type="tel" autoComplete="tel" value={authForm.p} onChange={e=>setAuthForm({...authForm,p:e.target.value})} placeholder="07XX XXX XXX"/>
      {authForm.usePass?<Field label="4-digit pass" type="password" inputMode="numeric" maxLength={4} value={authForm.k} onChange={e=>setAuthForm({...authForm,k:e.target.value})}/>:<>
        <Field label="Your name" autoComplete="name" value={authForm.n} onChange={e=>setAuthForm({...authForm,n:e.target.value})}/>
        <label className="check-label"><input type="checkbox" checked={authForm.savePass} onChange={e=>setAuthForm({...authForm,savePass:e.target.checked})}/> Create a 4-digit pass for this device</label>
        {authForm.savePass&&<Field label="Choose a 4-digit pass" type="password" inputMode="numeric" maxLength={4} value={authForm.k} onChange={e=>setAuthForm({...authForm,k:e.target.value})}/>}
      </>}
      <button className="btn" onClick={submitIntent}>{authForm.usePass?"Continue with pass":authForm.savePass?"Save pass & continue":"Continue"}</button>
      <p className="modal-note">Prototype: profile details and passes are stored on this device. No account is needed to browse.</p>
    </section></div>}
    {ticket&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setTicket(null)}}><section className="intent-modal" role="dialog" aria-modal="true" aria-labelledby="ticket-title">
      <button className="modal-close" aria-label="Close" onClick={()=>setTicket(null)}>×</button><span className="eyebrow">{ticket.duplicate?"Already received":"Request received"}</span><h2 id="ticket-title">Ticket {ticket.id}</h2>
      <p className="modal-copy">{ticket.duplicate?"Your request has already been received. Our agents will reach you soon.":"Thank you for trusting Houselets. Our agents will reach you soon. We have also emailed this ticket number to you."}</p>
      <button className="btn" onClick={()=>setTicket(null)}>Done</button>
    </section></div>}
    <div className={"toast"+(msg?" show":"")} role="status">{msg}</div>
  </>
}

function Home({L,reqs,setReqs,submitForm,cardP,requireProfile,navigate}){
  const [area,setArea]=useState("");
  const [budget,setBudget]=useState("");
  const [quickOpen,setQuickOpen]=useState(false);
  const [quickUser,setQuickUser]=useState(null);
  const [quickForm,setQuickForm]=useState({a:"",b:"",h:"",e:""});
  const submitQuick=async()=>{
    if(await submitForm("quick_request",{name:quickUser.n,phone:quickUser.p,area:quickForm.a,budget:quickForm.b,email:quickForm.e,honeypot:quickForm.h},"Request sent. We will call you.")){
      setReqs([...reqs,{l:"Quick request"+(quickForm.a?": "+quickForm.a:""),d:"Budget "+(quickForm.b||"any"),s:"Sent"}]);
      setQuickOpen(false);setQuickForm({a:"",b:"",h:"",e:""});
    }
  };
  const rec=[...L].sort((a,b)=>a.p-b.p).slice(0,4);
  const searchRooms=()=>{
    const params=new URLSearchParams();
    if(area)params.set("area",area);
    if(budget)params.set("max",budget);
    navigate(`/explore${params.size?`?${params}`:""}`);
  };
  return <>
    <section className="hero home-hero">
      <div className="hero-side"><HeroPreview listing={L.find(x=>x.id===1)||L[0]}/></div>
      <div className="hero-content">
        <span className="eyebrow">CERTIFIED HOUSING AGENCY</span>
        <h1>Verified homes. Clear prices. Built for everyone.</h1>
        <p>Browse checked rooms, apartments, and houses with real photos and upfront move-in costs. Open to everyone—no account needed to explore.</p>
        <div className="hero-search" role="search">
          <label>Location<select value={area} onChange={e=>setArea(e.target.value)}><option value="">All locations</option>{AREAS.map(a=><option key={a.slug} value={a.name}>{a.name}</option>)}</select></label>
          <label>Monthly budget<select value={budget} onChange={e=>setBudget(e.target.value)}><option value="">Any budget</option><option value="5000">Up to KES 5,000</option><option value="8000">Up to KES 8,000</option><option value="12000">Up to KES 12,000</option></select></label>
          <button onClick={searchRooms}>Search homes <span>→</span></button>
        </div>
        <aside className="unlock-promo" aria-labelledby="unlock-promo-title">
          <img className="unlock-promo-image" src="/images/hero/home-keys.jpg" alt="A renter smiling with her new home keys" loading="lazy" decoding="async"/>
          <div className="unlock-promo-copy">
            <span>YOUR NEXT HOME STARTS HERE</span>
            <h2 id="unlock-promo-title">Unlock your home today with us</h2>
            <p>Browse rooms and homes with clear prices and honest listing details.</p>
          </div>
        </aside>
        <aside className="quick-request-promo" aria-labelledby="quick-request-title">
          <img className="quick-request-image" src="/images/hero/quick-request-support.jpg" alt="Renters reviewing their housing options together" loading="lazy" decoding="async"/>
          <div className="quick-request-copy">
            <h2 id="quick-request-title">Can't find the right place for you? Worry no more.</h2>
            <p>Make a quick request and our team will match you with a place that fits your budget and needs.</p>
            <button id="quick-request" className="quick-request-button" onClick={()=>requireProfile(profile=>{setQuickUser(profile);setQuickOpen(true)},"Send a quick request")}>Make a quick request <span aria-hidden="true">→</span></button>
          </div>
        </aside>
      </div>
    </section>
    <ProductShowcase listing={L.find(x=>x.id===1)||L[0]}/>
    <section className="how-section">
      <div className="section-heading"><div><span>Simple and straightforward</span><h2>How Houselets works</h2></div></div>
      <div className="how-grid">
        <article><span>01</span><h3>Search your area</h3><p>Filter by neighbourhood and budget around your campus.</p></article>
        <article><span>02</span><h3>Check the details</h3><p>Compare rent, deposit, utilities and verification information.</p></article>
        <article><span>03</span><h3>Arrange a viewing</h3><p>Contact us to request a viewing. You can browse without an account.</p></article>
      </div>
    </section>
    <section className="featured-section">
      <div className="section-heading"><div><span>Available places to start your search</span><h2>Featured rooms</h2></div><Link to="/explore">View all rooms →</Link></div>
      <div className="featured-grid">{rec.map(x=><Card key={x.id} x={x} {...cardP}/>)}</div>
    </section>
    <WhyHouselets/>
    <ClientReviews/>
    <CommonQuestions/>
    <section className="area-section">
      <div className="section-heading"><div><span>Explore the neighbourhood</span><h2>Rooms around Kisii</h2></div></div>
      <div className="area-grid">{AREAS.map(a=><Link key={a.slug} to={`/rooms/${a.slug}`}><strong>{a.name}</strong><span>Near {a.campus}</span></Link>)}</div>
    </section>
    <section className="trust-band">
      <div><span className="eyebrow">Clear information. Safer decisions.</span><h2>Know what to ask before you visit.</h2><p>We show verification dates where available and clearly mark example listings. Always confirm availability and terms directly before paying.</p></div>
      <ul><li>Check rent and deposit separately</li><li>Ask about water, power and other costs</li><li>View the room before making payment</li></ul>
    </section>
    <section className="landlord-cta">
      <div><span className="eyebrow">For property owners</span><h2>Have a room to rent?</h2><p>Share the details with Houselets. We’ll confirm the information before it is listed.</p></div>
      <Link to="/landlords">List your room <span>→</span></Link>
    </section>
    <AboutSummary/>
    {quickOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setQuickOpen(false)}}><section className="intent-modal" role="dialog" aria-modal="true" aria-labelledby="quick-title">
      <button className="modal-close" aria-label="Close" onClick={()=>setQuickOpen(false)}>×</button><span className="eyebrow">Quick request</span><h2 id="quick-title">What kind of room do you need?</h2>
      <p className="modal-copy">We’ll contact you using the details you provided.</p>
      <Field label="Preferred area" value={quickForm.a} onChange={e=>setQuickForm({...quickForm,a:e.target.value})} placeholder="e.g. Mwembe"/>
      <Field label="Monthly budget (KES)" type="number" min="0" value={quickForm.b} onChange={e=>setQuickForm({...quickForm,b:e.target.value})} placeholder="5000"/>
      <Field label="Your email (we send your ticket here)" type="email" autoComplete="email" maxLength={120} value={quickForm.e} onChange={e=>setQuickForm({...quickForm,e:e.target.value})} placeholder="you@gmail.com"/>
      <Honey value={quickForm.h} onChange={e=>setQuickForm({...quickForm,h:e.target.value})}/>
      <button className="btn" onClick={submitQuick}>Send quick request</button>
    </section></div>}
  </>
}

function Explore({L,cardP}){
  const [params,setParams]=useSearchParams();
  const [q,setQ]=useState(params.get("area")||"");
  const [bud,setBud]=useState(Number(params.get("max"))||20000);
  const [sort,setSort]=useState("0");
  const [randomOrder,setRandomOrder]=useState(()=>shuffleListingIds(L));
  const selectedType=params.get("type")||"all";
  const areaSuggestions=[...new Set([...AREAS.map(a=>a.name),"Kisumu Ndogo","Nyamage","Roma","Nyaura"])];
  useEffect(()=>setRandomOrder(shuffleListingIds(L)),[L]);
  const typeCounts=PROPERTY_TYPES.map(type=>({
    ...type,
    count:L.filter(listing=>getPropertyType(listing)===type.id).length,
  })).filter(type=>type.count>0);
  const search=q.trim().toLowerCase();
  const matches=L.filter(x=>(selectedType==="all"||getPropertyType(x)===selectedType)&&x.p<=bud&&(x.n+" "+x.a+" "+(x.type||"")).toLowerCase().includes(search));
  const list=(search?matches:randomOrder.map(id=>L.find(x=>x.id===id)).filter(Boolean).filter(x=>(selectedType==="all"||getPropertyType(x)===selectedType)&&x.p<=bud)).sort((a,b)=>sort==="1"?a.p-b.p:sort==="2"?b.p-a.p:0);
  const setType=type=>{
    const next=new URLSearchParams(params);
    if(type==="all")next.delete("type");else next.set("type",type);
    setParams(next,{replace:true});
  };
  return <>
    <PageTitle eyebrow="Find your next room" title="Explore listings"/>
    <div className="search"><span aria-hidden="true">⌕</span><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by area or room" aria-label="Search by area or room" list="room-area-suggestions" autoComplete="off"/><datalist id="room-area-suggestions">{areaSuggestions.map(area=><option key={area} value={area}/>)}</datalist></div>
    <p className="search-hint">{search?"Matching rooms update as you type.":"Search by area or room, or browse a shuffled selection."}</p>
    <section className="type-filter" aria-label="Filter by property type">
      <span className="type-filter-title">Property type</span>
      <div className="chips type-chips">
        <button type="button" className={"chip type-chip"+(selectedType==="all"?" on":"")} aria-pressed={selectedType==="all"} onClick={()=>setType("all")}>
          All types <small>{L.length}</small>
        </button>
        {typeCounts.map(type=>(
          <button key={type.id} type="button" className={"chip type-chip"+(selectedType===type.id?" on":"")} aria-pressed={selectedType===type.id} onClick={()=>setType(type.id)}>
            {type.label} <small>{type.count}</small>
          </button>
        ))}
      </div>
    </section>
    <div className="budget"><div className="row"><span>Maximum monthly rent</span><strong>{bud>=20000?"Any":kes(bud)}</strong></div><input type="range" min="3000" max="20000" step="500" value={bud} onChange={e=>setBud(+e.target.value)} aria-label="Maximum monthly rent"/></div>
    <div className="result-row"><span>{list.length} listing{list.length===1?"":"s"}</span><select className="sort" value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort listings"><option value="0">Recommended</option><option value="1">Lowest rent</option><option value="2">Highest rent</option></select></div>
    <div className="grid">{list.map(x=><Card key={x.id} x={x} {...cardP}/>)}{!list.length&&<div className="empty">No rooms match. Try another area or higher budget.</div>}</div>
  </>
}

function AreaPage({L,cardP}){
  const {slug}=useParams();
  const area=AREAS.find(a=>a.slug===slug);
  if(!area)return <Navigate to="/explore" replace/>;
  const rooms=L.filter(x=>x.a.toLowerCase().replaceAll(" ","-")==slug);
  return <>
    <PageTitle eyebrow={area.campus} title={`Rooms in ${area.name}`} copy={`Browse student rooms around ${area.name}. ${area.distance} travel context; confirm the exact route before you visit.`}/>
    <div className="area-facts"><div><span>Area</span><strong>{area.name}</strong></div><div><span>Nearest campus</span><strong>{area.campus}</strong></div><div><span>Listings</span><strong>{rooms.length}</strong></div></div>
    <div className="grid">{rooms.map(x=><Card key={x.id} x={x} {...cardP}/>)}</div>
    {!rooms.length&&<div className="empty">No listings are currently published in this area.</div>}
  </>
}

function Detail({L,user,reqs,setReqs,sendToMake,showTicket,toast,requireProfile}){
  const {id}=useParams();
  const x=L.find(y=>y.id===Number(id));
  const [viewingOpen,setViewingOpen]=useState(false),[requester,setRequester]=useState(user);
  const [date,setDate]=useState(""),[time,setTime]=useState(""),[message,setMessage]=useState("");
  const [email,setEmail]=useState(()=>{try{return localStorage.getItem("hl-email")||""}catch{return ""}}),[budget,setBudget]=useState("");
  const [honeypot,setHoneypot]=useState(""),[requestError,setRequestError]=useState(""),[viewingSubmitting,setViewingSubmitting]=useState(false);
  const [reportOpen,setReportOpen]=useState(false),[reportForm,setReportForm]=useState({name:user?.n||"",phone:user?.p||"",message:"",honeypot:""});
  const [reportError,setReportError]=useState(""),[reportSubmitting,setReportSubmitting]=useState(false);
  const [photoIndex,setPhotoIndex]=useState(0);
  if(!x)return <div className="empty">This listing is no longer available.</div>;
  const photos=x.images?.length?x.images:x.img?[x.img]:[];
  const costs=upfrontCosts(x);
  const availability=availabilityLabel(x);
  const share=async()=>{if(navigator.share){try{await navigator.share({title:x.n,text:`${x.n} in ${x.a} – ${kes(x.p)} per month`,url:location.href})}catch{}}else{try{await navigator.clipboard.writeText(location.href);toast("Listing link copied")}catch{toast("Copy the address from your browser")}}};
  const whatsappText=[
    `${x.n} in ${x.a}`,
    `Rent: ${kes(x.p)} per month`,
    costs.knownTotal!==null?`Known upfront (first rent + deposit): ${kes(costs.knownTotal)}`:"",
    availability,
    location.href,
  ].filter(Boolean).join("\n");
  const whatsappHref=`https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
  const book=async()=>{
    setRequestError("");
    setViewingSubmitting(true);
    const result=await sendToMake("viewing_request",{
      listingId:x.id,listingTitle:x.n,area:x.a,rent:x.p,
      name:requester?.n,phone:requester?.p,preferredDate:date,preferredTime:time,
      message,honeypot,email,budget,
    });
    setViewingSubmitting(false);
    if(!result.ok){setRequestError(result.error);return}
    const when=[date,time].filter(Boolean).join(" ")||"To be arranged";
    try{localStorage.setItem("hl-email",email.trim())}catch{}
    if(!result.duplicate)setReqs([...reqs,{l:x.n,d:when,s:"Sent"}]);
    setViewingOpen(false);
    if(result.ticket)showTicket({id:result.ticket,duplicate:result.duplicate});else toast("Viewing request sent.");
  };
  const openReport=()=>{
    setReportForm({name:user?.n||"",phone:user?.p||"",message:"",honeypot:""});
    setReportError("");
    setReportOpen(true);
  };
  const report=async()=>{
    setReportError("");
    setReportSubmitting(true);
    const result=await sendToMake("listing_report",{
      listingId:x.id,listingTitle:x.n,area:x.a,rent:x.p,
      name:reportForm.name,phone:reportForm.phone,preferredDate:"",preferredTime:"",
      message:reportForm.message,honeypot:reportForm.honeypot,
    });
    setReportSubmitting(false);
    if(!result.ok){setReportError(result.error);return}
    setReportOpen(false);
    toast("Report sent. Thank you.");
  };
  return <>
    <Link className="back" to="/explore">← Back to explore</Link>
    <article className="detail-card">
      <div className="detail-photo">
        {photos.length?<img src={photos[photoIndex]} alt={`${x.n} photo ${photoIndex+1}`} fetchpriority="high"/>:<span aria-hidden="true">{x.e}</span>}
        <span className={"badge "+(x.v?"verified":"unverified")}>{x.v?`Verified ${x.v}`:x.example?"Example":"Not verified"}</span>
        {photos.length>1&&<div className="photo-controls"><button aria-label="Previous photo" onClick={()=>setPhotoIndex((photoIndex+photos.length-1)%photos.length)}>‹</button><span>{photoIndex+1} / {photos.length}</span><button aria-label="Next photo" onClick={()=>setPhotoIndex((photoIndex+1)%photos.length)}>›</button></div>}
      </div>
      <div className="detail-body">
        <span className="eyebrow">{x.a}</span><h1>{x.n}</h1>
        <div className="detail-price"><strong>{kes(x.p)}</strong><span>/ month</span></div>
        {x.distance&&<div className="distance">⌖ {x.distance}</div>}
        <section className="availability-check">
          <strong>{availability}</strong>
          <p>Availability is separate from verification. Confirm the room is still available before traveling.</p>
        </section>
        <section className="move-in-summary">
          <h2>Upfront cost estimate</h2>
          <dl>
            <div><dt>First month rent</dt><dd>{kes(x.p)}</dd></div>
            <div><dt>Deposit</dt><dd>{listedCost(x.deposit)||"Confirm with landlord"}</dd></div>
            <div><dt>Other one-time fees</dt><dd>{listedCost(x.otherFees)||"Not listed"}</dd></div>
          </dl>
          {costs.knownTotal!==null
            ?<p><strong>Known upfront costs: {kes(costs.knownTotal)}</strong><br/>{costs.feeNotListed?"Rent + listed deposit only; ask whether other charges apply.":costs.fees===null?"The listed fee is not a fixed amount and is excluded from this total. Confirm the full amount.":"Based on listed rent, deposit and one-time fees. Confirm all terms before paying."}</p>
            :<p>A total is not shown because the deposit is not listed as a fixed amount. Confirm all move-in costs before paying.</p>}
        </section>
        {x.d&&<p className="detail-copy">{x.d}</p>}
        <div className="facts">
          <div><span>Water</span><strong>{x.water||"Confirm"}</strong></div>
          <div><span>Power</span><strong>{x.power||"Confirm"}</strong></div>
        </div>
        <h2>Amenities</h2><div className="am">{x.am?.map(a=><span key={a}>✓ {a}</span>)}</div>
        <section className={"verification "+(x.v?"":"pending")}>
          <strong>{x.v?`Verified ${x.v}`:x.example?"Example listing":"Not verified"}</strong>
          <p>{x.v?"A Houselets check was recorded on this date. Confirm current availability and terms before visiting.":x.example?"Sample listing details; not a current availability or verification claim.":"This listing has not been verified by Houselets. Confirm the owner, room and price directly."}</p>
        </section>
        <section className="safety"><h2>Before you pay</h2><ul><li>View the room in person</li><li>Confirm the rent, deposit and utility terms</li><li>Verify ownership or agent authority</li><li>Pay only through a documented arrangement</li><li>Keep a receipt</li></ul></section>
        <section className="viewing-form"><h2>Interested in this room?</h2><p>Request a viewing and we’ll follow up on your preferred date.</p><button className="btn" onClick={()=>requireProfile(profile=>{setRequester(profile);setViewingOpen(true)},"Request a viewing")}>Request viewing</button></section>
        <div className="detail-actions"><button className="btn alt" onClick={share}>Share listing</button><a className="btn alt whatsapp-share" href={whatsappHref} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a><button className="btn alt" onClick={openReport}>Report listing</button></div>
      </div>
    </article>
    {viewingOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setViewingOpen(false)}}><section className="intent-modal" role="dialog" aria-modal="true" aria-labelledby="viewing-title">
      <button className="modal-close" aria-label="Close" onClick={()=>setViewingOpen(false)}>×</button><span className="eyebrow">Viewing request</span><h2 id="viewing-title">{x.n}</h2><p className="modal-copy">We’ll contact {requester?.n} at {requester?.p} to arrange a visit.</p>
      <Field label="Your email (we send your ticket here)" type="email" autoComplete="email" maxLength={120} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@gmail.com"/>
      <Field label="Your monthly budget (KES)" type="number" min="0" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="5000"/>
      <Field label="Preferred viewing date" type="date" value={date} onChange={e=>setDate(e.target.value)}/>
      <Field label="Preferred viewing time" type="time" value={time} onChange={e=>setTime(e.target.value)}/>
      <label>Message (optional)<textarea className="in form-message" rows="3" maxLength={500} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Add any details for the landlord or caretaker."/></label>
      <Honey value={honeypot} onChange={e=>setHoneypot(e.target.value)}/>
      {requestError&&<p className="make-form-error" role="alert">{requestError}</p>}
      <button className="btn" onClick={book} disabled={viewingSubmitting}>{viewingSubmitting?"Sending…":"Send viewing request"}</button>
    </section></div>}
    {reportOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setReportOpen(false)}}><section className="intent-modal" role="dialog" aria-modal="true" aria-labelledby="report-title">
      <button className="modal-close" aria-label="Close" onClick={()=>setReportOpen(false)}>×</button><span className="eyebrow">Listing report</span><h2 id="report-title">{x.n}</h2><p className="modal-copy">Tell us what concerns you about this listing.</p>
      <Field label="Your name" autoComplete="name" maxLength={80} value={reportForm.name} onChange={e=>setReportForm({...reportForm,name:e.target.value})}/>
      <Field label="Phone number" type="tel" autoComplete="tel" maxLength={20} placeholder="07XX XXX XXX" value={reportForm.phone} onChange={e=>setReportForm({...reportForm,phone:e.target.value})}/>
      <label>Report details (optional)<textarea className="in form-message" rows="4" maxLength={500} value={reportForm.message} onChange={e=>setReportForm({...reportForm,message:e.target.value})} placeholder="Describe the issue (up to 500 characters)."/></label>
      <Honey value={reportForm.honeypot} onChange={e=>setReportForm({...reportForm,honeypot:e.target.value})}/>
      {reportError&&<p className="make-form-error" role="alert">{reportError}</p>}
      <button className="btn" onClick={report} disabled={reportSubmitting}>{reportSubmitting?"Sending…":"Send report"}</button>
    </section></div>}
  </>
}

function Post({submitForm,toast}){
  const [f,setF]=useState({n:"",t:"",a:"",r:"",p:"",d:"",h:""});
  const u=k=>e=>setF({...f,[k]:e.target.value});
  const submit=async()=>{
    if(!f.t.trim()||!f.a.trim()||!f.r||!f.p.trim()){toast("Fill title, area, rent and phone");return}
    if(await submitForm("new_room",{listingTitle:f.t,area:f.a,rent:f.r,name:f.n,phone:f.p,message:f.d,honeypot:f.h},"Sent for verification.")){
      setF({n:"",t:"",a:"",r:"",p:"",d:"",h:""});
    }
  };
  return <>
    <PageTitle eyebrow="For landlords" title="Post a room" copy="Send the room details for verification before publishing."/>
    <div className="panel"><Field label="Room title" value={f.t} onChange={u("t")} placeholder="e.g. Self-contained bedsitter"/>
      <Field label="Area" value={f.a} onChange={u("a")} placeholder="e.g. Mwembe"/>
      <Field label="Monthly rent (KES)" type="number" value={f.r} onChange={u("r")}/>
      <Field label="Your name" autoComplete="name" value={f.n} onChange={u("n")}/>
      <Field label="Your phone number" type="tel" value={f.p} onChange={u("p")}/>
      <Field label="Details" value={f.d} onChange={u("d")} placeholder="Deposit, water, power and landmark"/>
      <Honey value={f.h} onChange={u("h")}/><button className="btn" onClick={submit}>Send for review</button>
    </div>
  </>
}

function Me({user,setUser,users,setUsers,saved,reqs,setSaved,setReqs,toast}){
  const [mode,setMode]=useState("in"),[f,setF]=useState({n:"",p:"",k:""});
  const u=k=>e=>setF({...f,[k]:e.target.value});
  if(user)return <>
    <PageTitle eyebrow="Your profile" title={user.n}/><p className="sub">{user.p}</p>
    <div className="panel"><div className="row"><span>Saved rooms</span><strong>{saved.length}</strong></div><div className="row"><span>Requests sent</span><strong>{reqs.length}</strong></div></div>
    <h2>Your viewing requests</h2><div className="panel">{reqs.length?reqs.slice().reverse().map((r,i)=><div className="request-item" key={`${r.l}-${i}`}><div><strong>{r.l}</strong><span>{r.d}</span></div><b>{r.s}</b></div>):<p className="sub">No requests yet. You can browse all rooms without signing in.</p>}</div>
    <button className="btn alt" onClick={()=>{setUser(null);toast("Signed out")}}>Sign out</button>
    <button className="btn danger" onClick={()=>{setUser(null);setUsers({});setSaved([]);setReqs([]);toast("Device data deleted")}}>Delete my device data</button>
    <p className="sub privacy-note">Demo accounts are stored on this device only. Production sign-in will use phone verification.</p>
  </>;
  const submit=async()=>{
    const p=f.p.replace(/\s/g,"");
    if(p.length<9||!/^\d{4}$/.test(f.k)){toast("Enter a valid phone number and 4-digit PIN");return}
    const h=await hash(p+f.k);
    if(mode==="up"){
      if(!f.n.trim()){toast("Add your name");return}
      if(users[p]){toast("Account exists. Sign in.");return}
      setUsers({...users,[p]:{n:f.n.trim().slice(0,40),h}});setUser({n:f.n.trim().slice(0,40),p});toast("Account created");
    }else{
      if(!users[p]||users[p].h!==h){toast("Wrong phone or PIN");return}
      setUser({n:users[p].n,p});toast("Welcome");
    }
  };
  return <>
    <PageTitle eyebrow="Guest access" title={mode==="in"?"Welcome back":"Create a profile"} copy="Browse freely. Sign in only to manage saved rooms and requests."/>
    <div className="seg"><button className={mode==="in"?"on":""} onClick={()=>setMode("in")}>Sign in</button><button className={mode==="up"?"on":""} onClick={()=>setMode("up")}>Create profile</button></div>
    <div className="panel">{mode==="up"&&<Field label="Name" value={f.n} onChange={u("n")}/>}<Field label="Phone number" type="tel" value={f.p} onChange={u("p")}/><Field label="4-digit PIN" type="password" inputMode="numeric" maxLength={4} value={f.k} onChange={u("k")}/><button className="btn" onClick={submit}>{mode==="in"?"Sign in":"Create profile"}</button></div>
    <p className="sub privacy-note">Current prototype only. The PIN is not secure account authentication.</p>
  </>
}

function Landlords(){
  return <><PageTitle eyebrow="Houselets for landlords" title="Publish rooms you can stand behind" copy="Posting is free while we launch."/>
    <div className="process"><div><span>1</span><strong>Send room details</strong><p>Add rent, deposit, utilities and photos.</p></div><div><span>2</span><strong>We verify</strong><p>Confirm availability and the landlord or caretaker.</p></div><div><span>3</span><strong>Go live</strong><p>Receive viewing requests with a clear status.</p></div></div>
  </>
}

function Legal(){
  const sections=[
    ["Privacy","Requests, names and phone numbers are used to match and contact you. In this prototype, saved rooms and demo account details remain on the same device."],
    ["Your choices","You can delete device data from the profile page. Remove submitted request data from the webhook or Supabase backend before production launch."],
    ["Terms","Listings can change quickly. View every room, confirm rent, deposit and agreement terms, and keep receipts before paying. Houselets does not collect rent or deposits."]
  ];
  return <><PageTitle eyebrow="Houselets" title="Privacy and terms"/>{sections.map(([title,copy])=><div className="panel" key={title}><h2>{title}</h2><p>{copy}</p></div>)}</>
}

function AboutSummary(){
  return <section className="about-summary" id="about">
    <div><span className="eyebrow">About Houselets</span><h2>Verified homes. Clear prices. No guesswork.</h2></div>
    <p>Houselets is a certified housing agency helping renters find rooms with clear costs, useful details and a more confident path to viewing.</p>
    <Link to="/about">More about Houselets →</Link>
  </section>
}

function AboutPage(){
  return <>
    <article className="about-page">
      <header className="about-hero">
        <p className="about-eyebrow">ABOUT HOUSELETS · CERTIFIED HOUSING AGENCY</p>
        <h1>Verified homes. Clear prices. No guesswork.</h1>
        <p className="about-lede">Houselets is a certified housing agency that makes finding a room simple and trustworthy. Browse real photos and full move-in costs freely—create an account only when you are ready to request a viewing.</p>
      </header>

      <section className="about-why">
        <span className="about-kicker">WHY HOUSELETS</span>
        <h2>Know the costs before you step out.</h2>
        <p>Clear rent, deposit, water, and power details sit right on every listing, so you know what to expect before arranging a visit.</p>
      </section>

      <section className="about-checks" aria-labelledby="about-checks-title">
        <div className="about-section-heading">
          <span className="about-kicker">HOW WE CHECK LISTINGS</span>
          <h2 id="about-checks-title">What “Verified [Date]” confirms</h2>
          <p>A verification badge is date-stamped and tied to specific checks—not a promise that availability can never change.</p>
        </div>
        <div className="about-check-grid">
          <article className="about-check-card"><span>01</span><h3>Real property</h3><p>The room exists and matches the photos shown.</p></article>
          <article className="about-check-card"><span>02</span><h3>Authorized contact</h3><p>The landlord or caretaker is reachable and cleared to rent it.</p></article>
          <article className="about-check-card"><span>03</span><h3>Upfront terms</h3><p>Rent, deposit, and utility details are clearly stated.</p></article>
          <article className="about-check-card"><span>04</span><h3>Current status</h3><p>Taken rooms are updated or removed promptly.</p></article>
        </div>
      </section>

      <section className="about-transparency">
        <div><span className="about-kicker">BUILT FOR TRANSPARENCY</span><h2>Browse first. Decide with confidence.</h2></div>
        <div><p>Explore openly, with honest labels: example listings are clearly marked and we do not use fake counters. Always view a room in person and confirm the terms before sending money.</p></div>
      </section>

      <div className="about-actions">
        <Link className="about-action-primary" to="/explore">Browse Rooms</Link>
        <Link className="about-action-secondary" to="/post">List a Property</Link>
      </div>
    </article>
  </>
}

function SafetyPage(){
  return <>
    <PageTitle eyebrow="Safety guide" title="Stay careful when viewing or renting" copy="Use this checklist before sharing money or personal information."/>
    <div className="safety-page-list">
      <article><b>View the actual room</b><p>Visit in person and confirm the address and condition match the listing.</p></article>
      <article><b>Confirm who you are dealing with</b><p>Ask whether the contact is the owner or an authorised caretaker.</p></article>
      <article><b>Agree every cost in writing</b><p>Confirm rent, deposit, water, power, and any other charges before paying.</p></article>
      <article><b>Keep a record</b><p>Use a written agreement and keep receipts for any payment.</p></article>
      <article><b>Report concerns</b><p>Use “Report listing” on a room profile if details seem inaccurate or suspicious.</p></article>
    </div>
  </>
}

function TermsPage(){
  return <><PageTitle eyebrow="Houselets" title="Terms of use" copy="Please confirm room information directly before making a rental decision."/>
    <div className="panel"><h2>Listings</h2><p>Room availability, prices and details may change. Verification dates describe a past check and do not guarantee that a room is still available or that an owner’s circumstances have not changed.</p></div>
    <div className="panel"><h2>Payments and tenancy</h2><p>Houselets does not collect rent or deposits and is not a party to a tenancy agreement. View the room, verify the person you are dealing with, document the terms and keep receipts.</p></div>
    <div className="panel"><h2>Requests</h2><p>When you submit a request, you agree that Houselets may use the contact details you provide to respond to that request.</p></div>
  </>
}

function DataDeletionPage(){
  return <><PageTitle eyebrow="Your data" title="Data deletion" copy="You can clear the information stored by this prototype on this device."/>
    <div className="panel"><h2>Delete device data</h2><p>Open your profile and choose “Delete my device data” to clear the local demo profile, saved rooms and request history.</p><Link className="btn-link" to="/me">Open profile</Link></div>
    <div className="panel"><h2>Requests sent to Houselets</h2><p>Requests sent through a configured webhook may also be stored by that service. This prototype does not provide a public support contact, so add your verified contact channel before launch.</p></div>
  </>
}

function ContactPage(){
  return <><PageTitle eyebrow="Contact Houselets" title="How can we help?" copy="Use the right flow so your message reaches the team with the details we need."/>
    <div className="contact-grid"><Link to="/#quick-request"><strong>Looking for a room?</strong><span>Send a quick request from the homepage.</span></Link><Link to="/post"><strong>Have a room to list?</strong><span>Submit your room details for review.</span></Link><Link to="/safety"><strong>Concerned about a listing?</strong><span>Review our safety guide or report the listing from its profile.</span></Link></div>
  </>
}

function SiteFooter(){
  return <footer className="site-footer">
    <div className="footer-main">
      <section className="footer-about"><Link className="brand" to="/" aria-label="Houselet home"><img className="brand-logo" src="/images/houselets-mark.png" alt=""/><b>Houselet</b></Link><p>Helping students near Kisii University and Kisii National Polytechnic find checked off-campus rooms without hidden Houselets fees.</p><p className="footer-verify">Listings with a verification date were checked by Houselets. Always reconfirm availability, terms and identity before paying.</p></section>
      <section className="footer-links"><h2>Explore</h2><Link to="/about">About</Link><Link to="/landlords">For Landlords</Link><Link to="/safety">Safety Guide</Link></section>
      <section className="footer-links"><h2>Information</h2><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms</Link><Link to="/data-deletion">Data Deletion</Link><Link to="/contact">Contact</Link></section>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Houselets · Kisii, Kenya</span><Link to="/explore">Browse rooms</Link></div>
  </footer>
}
