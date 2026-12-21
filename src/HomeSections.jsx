import {useCallback,useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {REVIEWS,SAMPLE,STATS} from "./homeSectionsData.js";
import "./home-sections.css";

const FEATURES=[
  {icon:"check",title:"Rooms checked first",copy:"We call landlords, and a Verified date shows only after we confirm."},
  {icon:"open",title:"Open to everyone",copy:"Search and request without an account."},
  {icon:"campus",title:"Built around campus",copy:"Estates near Kisii University and Kisii National Polytechnic."},
  {icon:"cost",title:"Clear costs",copy:"Rent, deposit, water and power shown up front."},
];

const FAQS=[
  {
    question:"What does a “Verified” date mean?",
    answer:"It tells you when Houselets last checked the property details, the landlord or caretaker’s authority, the listed costs and the room’s reported availability. It is not a guarantee of condition or availability today, so confirm the details and view the room in person.",
  },
  {
    question:"Can I browse rooms without creating an account?",
    answer:"Yes. You can explore listings and compare areas and prices without signing in. We ask for your contact details only when you choose an action such as requesting a viewing.",
  },
  {
    question:"What costs should I confirm before moving in?",
    answer:"Check the monthly rent, deposit, water and power arrangements, plus any other one-off charges. Ask the landlord or caretaker to confirm the full amount and payment terms before you make a decision.",
  },
  {
    question:"Is it safe to pay before viewing a room?",
    answer:"We recommend viewing the room in person first, confirming who is authorized to rent it, and agreeing on the terms in writing. Do not send money based only on photos or a message.",
  },
  {
    question:"How do I request a viewing?",
    answer:"Open a room listing and choose Request Viewing, or send a Quick Request if you are still deciding what you need. Share your contact details so the landlord or caretaker can follow up and arrange a time.",
  },
  {
    question:"How can I list a room or property?",
    answer:"Choose Post a room and send the property details, costs and photos for review. Houselets may contact you to confirm the information before the listing is published.",
  },
  {
    question:"Are the reviews and figures shown here real?",
    answer:"Items marked “Sample review” and “Sample figures” are illustrative placeholders, not customer testimonials or live totals. They should be replaced with checked information before launch.",
  },
];

function FeatureIcon({name}){
  const paths={
    check:<><path d="M12 3.5 19 6v5.1c0 4.5-2.9 7.7-7 9.4-4.1-1.7-7-4.9-7-9.4V6l7-2.5Z"/><path d="m8.8 11.8 2.1 2.1 4.4-4.5"/></>,
    open:<><path d="M5 5.5h8.5a3 3 0 0 1 3 3V19H8a3 3 0 0 1-3-3V5.5Z"/><path d="M16.5 8.5h2.5v10h-8"/><path d="M8.5 9.5h4.5M8.5 12.5h4.5"/></>,
    campus:<><path d="m3.5 9 8.5-5 8.5 5-8.5 5-8.5-5Z"/><path d="M6.5 11v5.5c3.5 2.7 7.5 2.7 11 0V11"/><path d="M20.5 9v6"/></>,
    cost:<><path d="M5 5h14v14H5z"/><path d="M8.5 9h7M8.5 12h7M8.5 15h4"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export function WhyHouselets(){
  const hasStats=STATS.length>0&&!STATS.every(stat=>Number(stat.value)===0);
  return <section className="home-section houselets-why" aria-labelledby="why-houselets-title">
    <header className="home-section-heading">
      <span className="home-section-kicker">WHY HOUSELETS</span>
      <h2 id="why-houselets-title">Made for students and landlords in Kisii</h2>
      <p>Find a room with the details you need, or connect with renters looking for a place to call home. Houselets keeps browsing open and the important costs clear from the start.</p>
    </header>
    {SAMPLE&&<p className="sample-stats-note">Sample figures. Replace with real numbers before launch.</p>}
    {hasStats&&<dl className="houselets-stats">{STATS.map(stat=><div className="houselets-stat" key={stat.label}><dd>{Number(stat.value).toLocaleString()}</dd><dt>{stat.label}</dt></div>)}</dl>}
    <div className="houselets-features">{FEATURES.map(feature=><article className="houselets-feature" key={feature.title}>
      <span className="houselets-feature-icon"><FeatureIcon name={feature.icon}/></span>
      <div><h3>{feature.title}</h3><p>{feature.copy}</p></div>
    </article>)}</div>
  </section>;
}

export function ProductShowcase({listing}){
  const photo=listing?.images?.[0]||listing?.img||"/images/hero/hero-bedsitter.jpg";
  const title=listing?.n||"Student room near campus";
  const area=listing?.a||"Kisii";
  const price=Number(listing?.p||0).toLocaleString("en-KE");

  return <section className="home-section product-showcase" aria-labelledby="product-showcase-title">
    <header className="home-section-heading">
      <span className="home-section-kicker">MADE FOR BOTH SIDES</span>
      <h2 id="product-showcase-title">Find a room. Share a room. Start on your phone.</h2>
      <p>Compare the details that matter as a renter, or send your room to Houselets for review as a property owner.</p>
    </header>
    <div className="product-showcase-phones">
      <article className="product-phone-card" aria-labelledby="owner-phone-title">
        <div className="product-phone">
          <div className="product-phone-screen">
            <div className="product-phone-top">
              <span>9:41</span><span aria-hidden="true">● 5G ▰</span>
            </div>
            <div className="product-phone-brand"><span className="product-phone-mark">H</span><span>Houselets <small>FOR PROPERTY OWNERS</small></span></div>
            <div className="product-phone-banner owner">
              <span>LIST YOUR ROOM</span>
              <h3 id="owner-phone-title">Help the right renter find you.</h3>
              <p>Share clear details. We’ll review them before publishing.</p>
            </div>
            <div className="product-phone-body">
              <span className="product-phone-label">{listing?.example?"SAMPLE LISTING":"ROOM PREVIEW"}</span>
              <div className="product-room-preview">
                <img src={photo} alt={title} loading="lazy" decoding="async"/>
                <div><strong>{title}</strong><span>{area} · Kisii</span></div>
              </div>
              <div className="product-price-row"><span>Monthly rent</span><strong>KES {price}</strong></div>
              <div className="product-phone-note"><span aria-hidden="true">✓</span> Add deposit, utilities and room details</div>
              <Link className="product-phone-action" to="/post">Post a room <span aria-hidden="true">→</span></Link>
              <p className="product-phone-footnote">Houselets checks submissions before they go live.</p>
            </div>
          </div>
        </div>
        <p className="product-phone-caption"><strong>For property owners</strong><span>Submit a listing for review in a few simple steps.</span></p>
      </article>
      <article className="product-phone-card renter" aria-labelledby="renter-phone-title">
        <div className="product-phone">
          <div className="product-phone-screen">
            <div className="product-phone-top">
              <span>9:41</span><span aria-hidden="true">● 5G ▰</span>
            </div>
            <div className="product-phone-brand"><span className="product-phone-mark renter-mark">R</span><span>Houselets <small>ROOMS AROUND KISII</small></span></div>
            <div className="product-phone-banner renter-banner">
              <span>YOUR NEXT HOME</span>
              <h3 id="renter-phone-title">A room that fits your plans.</h3>
              <p>Browse freely. Check the costs before you visit.</p>
              <div className="product-filter-pills"><span>{area}</span><span>Under KES 10,000</span></div>
            </div>
            <div className="product-phone-body renter-body">
              <span className="product-phone-label">{listing?.example?"SAMPLE ROOM":"ROOM TO EXPLORE"}</span>
              <div className="product-room-image"><img src={photo} alt={title} loading="lazy" decoding="async"/></div>
              <div className="product-room-heading"><div><strong>{title}</strong><span>⌖ {area}</span></div><span className="product-save-mark" aria-hidden="true">♡</span></div>
              <div className="product-price-row"><span>per month</span><strong>KES {price}</strong></div>
              <div className="product-phone-note"><span aria-hidden="true">✓</span> Rent and deposit shown up front</div>
              <Link className="product-phone-action" to={listing?.id?`/room/${listing.id}`:"/explore"}>View room <span aria-hidden="true">→</span></Link>
              <p className="product-phone-footnote">Confirm availability and terms before making a decision.</p>
            </div>
          </div>
        </div>
        <p className="product-phone-caption"><strong>For renters</strong><span>Compare photos, area and upfront costs before requesting a viewing.</span></p>
      </article>
    </div>
    <div className="product-showcase-actions">
      <Link to="/explore">Explore rooms <span aria-hidden="true">→</span></Link>
      <Link to="/post">List a room <span aria-hidden="true">→</span></Link>
    </div>
  </section>;
}

function StarIcon({filled=true}){
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={filled?"review-star filled":"review-star"}><path d="m12 2.8 2.8 5.7 6.3.9-4.55 4.45 1.08 6.28L12 17.17l-5.63 2.96 1.08-6.28L2.9 9.4l6.3-.9L12 2.8Z"/></svg>;
}

function StarRating({value,label}){
  return <span className="review-stars" role="img" aria-label={label||`${value} out of 5 stars`}>{Array.from({length:5},(_,i)=><StarIcon key={i} filled={i<value}/>)}</span>;
}

function IllustratedAvatar({avatar}){
  const colors=avatar||{background:"#E8E2D6",skin:"#8D573B",hair:"#241A19",clothing:"#345B47",style:"short"};
  const longHair=colors.style==="long";
  return <svg className="review-avatar-art" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="32" fill={colors.background}/>
    {longHair&&<path d="M15 33c-2-15 5-25 17-25s19 10 17 25l-2 25h-9l-1-18H27l-1 18h-9l-2-25Z" fill={colors.hair}/>}
    <path d="M8 64c1-13 10-20 24-20s23 7 24 20H8Z" fill={colors.clothing}/>
    <path d="M25 42c2 4 12 4 14 0l-2-8H27l-2 8Z" fill={colors.skin}/>
    <ellipse cx="32" cy="29" rx="13" ry="16" fill={colors.skin}/>
    {!longHair&&<path d="M19 27c-1-12 5-19 14-19 10 0 15 7 13 19-3-1-5-5-6-9-4 4-11 6-21 6v3Z" fill={colors.hair}/>}
    {longHair&&<path d="M19 27c-1-12 5-19 14-19 10 0 15 7 13 19-4-1-7-5-8-9-5 4-11 6-19 6v3Z" fill={colors.hair}/>}
    <path d="M27 32h.2M37 32h.2" stroke="#38251D" strokeWidth="2.3" strokeLinecap="round"/>
    <path d="M29 38c2 1.5 4 1.5 6 0" fill="none" stroke="#714231" strokeWidth="1.4" strokeLinecap="round"/>
  </svg>;
}

function ReviewAvatar({review}){
  const [photoFailed,setPhotoFailed]=useState(false);
  if(review.photo&&!photoFailed)return <img className="review-avatar" src={review.photo} alt={`${review.firstName} ${review.initial}`} loading="lazy" decoding="async" onError={()=>setPhotoFailed(true)}/>;
  return <span className="review-avatar"><IllustratedAvatar avatar={review.avatar}/></span>;
}

export function ClientReviews(){
  const trackRef=useRef(null);
  const resumeTimer=useRef(null);
  const hovering=useRef(false);
  const touching=useRef(false);
  const toastTimer=useRef(null);
  const [activeIndex,setActiveIndex]=useState(0);
  const [autoplayPaused,setAutoplayPaused]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(false);
  const [name,setName]=useState("");
  const [rating,setRating]=useState(0);
  const [text,setText]=useState("");
  const [honeypot,setHoneypot]=useState("");
  const [toast,setToast]=useState("");
  const [error,setError]=useState("");
  const [submitting,setSubmitting]=useState(false);

  const moveTo=useCallback((index)=>{
    const track=trackRef.current;
    if(!track)return;
    const next=(index+REVIEWS.length)%REVIEWS.length;
    track.scrollTo({left:next*track.clientWidth,behavior:reducedMotion?"auto":"smooth"});
    setActiveIndex(next);
  },[reducedMotion]);

  const pauseAutoplay=()=>{
    window.clearTimeout(resumeTimer.current);
    setAutoplayPaused(true);
  };

  const resumeAfterQuiet=()=>{
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current=window.setTimeout(()=>{
      if(!hovering.current&&!touching.current)setAutoplayPaused(false);
    },6000);
  };

  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReducedMotion(media.matches);
    update();
    media.addEventListener?.("change",update);
    return ()=>media.removeEventListener?.("change",update);
  },[]);

  useEffect(()=>{
    if(reducedMotion||autoplayPaused||REVIEWS.length<2)return;
    const timer=window.setTimeout(()=>moveTo(activeIndex+1),4500);
    return ()=>window.clearTimeout(timer);
  },[activeIndex,autoplayPaused,reducedMotion,moveTo]);

  useEffect(()=>()=>{window.clearTimeout(resumeTimer.current);window.clearTimeout(toastTimer.current)},[]);

  const handleScroll=()=>{
    const track=trackRef.current;
    if(!track||!track.clientWidth)return;
    const index=Math.round(track.scrollLeft/track.clientWidth);
    setActiveIndex(Math.min(index,REVIEWS.length-1));
  };

  const showToast=message=>{
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current=window.setTimeout(()=>setToast(""),5000);
  };

  const submitReview=async event=>{
    event.preventDefault();
    setError("");
    if(honeypot.trim())return;
    if(!name.trim()||!text.trim()||rating<1||rating>5){
      setError("Enter your name, choose a rating and write a short review.");
      return;
    }
    const webhook=import.meta.env.VITE_REVIEW_WEBHOOK_URL||"";
    if(!webhook){
      setError("Review submissions are not connected yet. Please try again later.");
      return;
    }
    setSubmitting(true);
    try{
      const response=await fetch(webhook,{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          type:"review_submission",
          name:name.trim().slice(0,80),
          rating,
          review:text.trim().slice(0,1000),
          status:"pending_review",
          submittedAt:new Date().toISOString(),
        }),
      });
      if(!response.ok)throw new Error(`Review webhook returned ${response.status}`);
      setName("");setRating(0);setText("");setHoneypot("");
      showToast("Thanks! We check reviews before showing them.");
    }catch(submissionError){
      console.error("Could not submit Houselets review",submissionError);
      setError("We couldn't send your review. Check your connection and try again.");
    }finally{
      setSubmitting(false);
    }
  };

  const average=REVIEWS.length?REVIEWS.reduce((total,review)=>total+review.rating,0)/REVIEWS.length:0;
  const onMouseEnter=()=>{hovering.current=true;pauseAutoplay()};
  const onMouseLeave=()=>{hovering.current=false;resumeAfterQuiet()};
  const onTouchStart=()=>{touching.current=true;pauseAutoplay()};
  const onTouchEnd=()=>{touching.current=false;resumeAfterQuiet()};

  return <section className="home-section client-reviews" aria-labelledby="client-reviews-title">
    <header className="home-section-heading">
      <span className="home-section-kicker">CLIENT EXPERIENCE</span>
      <h2 id="client-reviews-title">What our clients say</h2>
    </header>
    {REVIEWS.length>0?<>
      <div className="review-rating-summary">
        <strong>{average.toFixed(1)}</strong>
        <div><StarRating value={Math.round(average)} label={`${average.toFixed(1)} out of 5 average rating`}/><span>{REVIEWS.length} {SAMPLE?"sample reviews":"reviews"}</span></div>
      </div>
      <div className="review-slider">
        <div className="review-track" ref={trackRef} role="group" aria-label="Client reviews" tabIndex={0}
          onScroll={handleScroll} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}
          onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}
          onWheel={()=>{pauseAutoplay();resumeAfterQuiet()}}>
          {REVIEWS.map((review,index)=><article className="review-card" key={`${review.firstName}-${review.initial}-${index}`} aria-roledescription="slide" aria-label={`Review ${index+1} of ${REVIEWS.length}`}>
            {SAMPLE&&<span className="sample-review-label">Sample review</span>}
            <span className="review-quote" aria-hidden="true">“</span>
            <p className="review-text">{review.text}</p>
            <div className="review-author">
              <ReviewAvatar review={review}/>
              <div className="review-author-info"><strong>{review.firstName} {review.initial}</strong><span>{review.role}</span><span>{review.estate}</span></div>
              <StarRating value={review.rating}/>
            </div>
          </article>)}
        </div>
        <div className="review-pagination" aria-label="Choose a review">
          {REVIEWS.map((review,index)=><button key={`${review.firstName}-${index}`} type="button" className={index===activeIndex?"active":""} aria-label={`Go to review ${index+1}`} aria-current={index===activeIndex?"true":undefined} onClick={()=>{pauseAutoplay();moveTo(index);resumeAfterQuiet()}}/> )}
        </div>
      </div>
    </>:<p className="no-reviews">No reviews yet. Be the first to share your experience.</p>}
    <form className="review-form" onSubmit={submitReview} noValidate>
      <div className="review-form-heading"><h3>Share your experience with us to help us improve our services</h3><p>Submissions are reviewed before they can appear here.</p></div>
      <label className="review-form-field">Name<input required autoComplete="name" maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label>
      <fieldset className="review-rating-field"><legend>Your rating</legend><div className="review-rating-buttons">
        {[1,2,3,4,5].map(value=><button type="button" key={value} aria-label={`Rate ${value} out of 5`} aria-pressed={rating===value} className={value<=rating?"selected":""} onClick={()=>setRating(value)}><StarIcon filled={value<=rating}/></button>)}
      </div></fieldset>
      <label className="review-form-field">Your review<textarea required rows={4} maxLength={1000} value={text} onChange={event=>setText(event.target.value)} placeholder="Share a helpful detail about your experience."/></label>
      <div className="review-honeypot" aria-hidden="true"><label htmlFor="review-website">Leave this field empty</label><input id="review-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={event=>setHoneypot(event.target.value)}/></div>
      {error&&<p className="review-error" role="alert">{error}</p>}
      <button className="review-submit" type="submit" disabled={submitting}>{submitting?"Sending…":"Send review"}</button>
      <p className="review-toast" role="status" aria-live="polite">{toast}</p>
    </form>
  </section>;
}

export function CommonQuestions(){
  return <section className="home-section faq-section" aria-labelledby="common-questions-title">
    <header className="home-section-heading">
      <span className="home-section-kicker">COMMON QUESTIONS</span>
      <h2 id="common-questions-title">What our clients ask</h2>
      <p>Clear answers about browsing, viewings, costs and listing a property.</p>
    </header>
    <div className="faq-list">
      {FAQS.map(({question,answer})=><details className="faq-item" key={question}>
        <summary className="faq-question">{question}</summary>
        <div className="faq-answer"><p>{answer}</p></div>
      </details>)}
    </div>
  </section>;
}
