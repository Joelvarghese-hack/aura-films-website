let sharp=null; try{ sharp=(await import('sharp')).default; }catch(e){ console.warn('sharp unavailable, using cached tones'); }
import { readdirSync, readFileSync } from 'fs';
import { createHash } from 'crypto';
/* asset version tags: a changed file always gets a new URL, so no browser keeps a stale copy */
const V=f=>createHash('md5').update(readFileSync(f)).digest('hex').slice(0,8);
import { writeFile, readFile } from 'fs/promises';
/* The website is everything inside public/ and nothing else. Cloudflare publishes only that folder
   (see wrangler.toml), so notes, scripts and this generator can never be opened from the web. */
const PUB='../public/';
const IMG='images/';
const DIMS=JSON.parse(await readFile(new URL('./image-dims.json',import.meta.url)));
/* Live booking: paste your Calendly link here (e.g. https://calendly.com/aurafilms/consultation).
   Leave '' and the "Book a Date" buttons keep going to the contact form. */
const CALENDLY='https://calendly.com/itsaurafilms/30min';
/* Spam protection = honeypot field + Web3Forms' built-in server-side filter
   (both free, both active). hCaptcha is OFF: the free-plan shared key cannot be
   verified from a custom domain, which silently rejected real submissions.
   Only set a key here with a paid Web3Forms plan that supports your own key. */
const HCAPTCHA='';

/* Wrap photo <img>s in <picture> with a WebP source + real width/height (cuts
   bandwidth and stops layout shift). Logos are left untouched. */
function pictureize(html){
  return html.replace(/<img\b([^>]*?)\ssrc="images\/([^"]+)"([^>]*)>/g,(m,pre,name,post)=>{
    if(/logo/i.test(name)) return m;
    const d=DIMS[name];
    const attrs=pre+post;
    const wh=(d&&!/\bwidth=/.test(attrs))?` width="${d[0]}" height="${d[1]}"`:'';
    return `<picture><source type="image/webp" srcset="images/${name}.webp"><img${pre} src="images/${name}"${post}${wh}></picture>`;
  });
}
/* Add a #main landmark + skip-link target, then apply pictureize. */
function finalize(html){
  html=html.replace('<main class="legal">','<main id="main" class="legal">');
  if(!/id="main"/.test(html)){
    html=html.replace('<header class="','<main id="main"><header class="');
    html=html.replace('<footer class="footer">','</main>\n<footer class="footer">');
  }
  return pictureize(html);
}

/* ── colour: every photograph lends the page its tone ──
   The hue that covers the most of the frame wins (a hint of red never beats a sky
   of blue). Mostly-bright frames give an ivory page with dark text; everything else
   gives a deep jewel tone (emerald, sapphire, garnet, plum, cognac) that keeps light
   text readable. Tones are cached so the site still builds without sharp. */
const TONES_FILE=new URL('./tones.json',import.meta.url);
const TONE_V=4;
let TONES={};
try{ const c=JSON.parse(await readFile(TONES_FILE,'utf8')); if(c._v===TONE_V) TONES=c; }catch(e){}
async function pixelsOf(file){
  const {data}=await sharp(PUB+'images/'+file).resize(48,48,{fit:'inside'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  return data;
}
function hsl2rgb(h,s,l){
  const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
  const f=t=>{if(t<0)t+=1;if(t>1)t-=1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};
  return [f(h+1/3),f(h),f(h-1/3)].map(x=>Math.round(x*255)).join(',');
}
/* hue families, each deepened toward its most luxurious reading (degrees) */
function jewel(deg){
  if(deg<15||deg>=325) return 345;        /* reds, pinks  -> garnet  */
  if(deg<45) return 22;                    /* oranges, skin-> cognac  */
  if(deg<75) return 34;                    /* yellows, gold-> amber   */
  if(deg<165) return 152;                  /* greens       -> emerald */
  if(deg<200) return 184;                  /* teals        -> deep teal */
  if(deg<262) return 222;                  /* blues        -> sapphire */
  return 282;                              /* violets      -> plum    */
}
function toneFrom(buffers){
  const bins=new Float64Array(24),hx=new Float64Array(24),hy=new Float64Array(24);
  let n=0,bright=0,chroma=0;
  for(const data of buffers) for(let i=0;i<data.length;i+=3){
    const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255;n++;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,v=mx,s=mx?d/mx:0,l=(mx+mn)/2;
    if(l>.8&&s<.22) bright++;
    if(s<.18||v<.16) continue;
    let h=d===0?0:mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4; h*=60;
    const k=Math.floor(h/15)%24;
    let w=s*(.35+.65*v);                   /* area first, with a mild pull toward vivid pixels */
    if(h>=70&&h<165) w*=.7;                /* grass and leaves count, but less than the subject */
    bins[k]+=w;hx[k]+=w*Math.cos(h*Math.PI/180);hy[k]+=w*Math.sin(h*Math.PI/180);chroma+=w;
  }
  let best=0,bs=-1;
  for(let k=0;k<24;k++){const sc=bins[(k+23)%24]*.5+bins[k]+bins[(k+1)%24]*.5;if(sc>bs){bs=sc;best=k;}}
  let X=0,Y=0;for(const j of [(best+23)%24,best,(best+1)%24]){X+=hx[j];Y+=hy[j];}
  const hue=((Math.atan2(Y,X)*180/Math.PI)+360)%360,share=chroma/n;
  if(bright/n>.36) return hsl2rgb((share>.06?hue:38)/360,share>.06?.20:.13,.912);  /* eggshell, marble, warm chalk */
  if(share<.07) return hsl2rgb((share>.03?jewel(hue):28)/360,.17,.155);             /* tinted charcoal, never flat black */
  const j=jewel(hue),sat=Math.min(.60,Math.max(.40,share*1.7));
  return hsl2rgb(j/360,sat,j>=140&&j<300?.19:.17);   /* deep enough for light text, bright enough to read as a colour */
}
if(sharp){
  TONES={_v:TONE_V};
  for(const f of readdirSync(PUB+'images').filter(f=>/.jpe?g$/i.test(f)&&!/^c_/.test(f))){
    try{TONES[f]=toneFrom([await pixelsOf(f)]);}catch(e){TONES[f]='22,18,16';}
  }
}
/* a gallery section takes the colour family most of its photographs share.
   Averaging every pixel just makes mud, so each photograph votes with its own tone
   and the winning family is averaged on its own. */
function familyOf(rgb){
  const [r,g,b]=rgb.split(',').map(Number);
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
  if(mx-mn<12) return 'neutral';
  let h=0;const d=mx-mn;
  h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;
  return String(jewel(h*60));
}
let FAM_ALL=null;const TAKEN=new Set();   /* neighbouring sections should not repeat a colour */
function famCounts(list){ const c={}; for(const f of list){ const t=TONES[f]; if(t) c[familyOf(t)]=(c[familyOf(t)]||0)+1; } return c; }
async function catTone(key,files){
  if(!TONES['cat:'+key]){
    if(!FAM_ALL) FAM_ALL=famCounts(Object.keys(TONES).filter(k=>!k.startsWith('cat:')&&k!=='_v'));
    const total=Object.values(FAM_ALL).reduce((a,b)=>a+b,0);
    const mine=famCounts(files),n=files.length;
    /* a family that is common here but rare across the whole library says most about this section */
    let best=null,bs=-1;
    for(const [fam,c] of Object.entries(mine)){
      if(c<2||fam==='neutral'||TAKEN.has(fam)) continue;
      const lift=(c/n)/((FAM_ALL[fam]||1)/total);
      const score=lift*Math.min(1,c/4);
      if(score>bs){ bs=score; best=fam; }
    }
    if(!best) best=Object.entries(mine).sort((x,y)=>y[1]-x[1])[0]?.[0];
    if(best) TAKEN.add(best);
    const hits=files.map(f=>TONES[f]).filter(t=>t&&familyOf(t)===best).map(t=>t.split(',').map(Number));
    TONES['cat:'+key]=hits.length?hits.reduce((a,c)=>a.map((v,k)=>v+c[k]/hits.length),[0,0,0]).map(Math.round).join(','):'26,21,18';
  }
  return TONES['cat:'+key];
}
const T=f=>TONES[f]||'22,18,16';


/* ── icons ── */
const arrow=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const tick=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>`;
const star=`<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.7-5.1 4.6 1.4 6.8L12 17.8 5.9 20.4l1.4-6.8L2.2 9.6l6.9-.7z"/></svg>`;
const chevL=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>`;
const chevR=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;

/* ── head: Clash Display (self-hosted) + Playfair Display ── */
const SITE='https://itsaurafilms.com/';
const analytics=`<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',security_storage:'granted'});
window.auraAnalytics=function(){if(window.__auraGA)return;window.__auraGA=1;
gtag('consent','update',{analytics_storage:'granted'});
var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=G-GMDL0XG02W';document.head.appendChild(s);
gtag('js',new Date());gtag('config','G-GMDL0XG02W');};
(function(){var c=null;try{c=localStorage.getItem('aura_cookie_choice');}catch(e){}if(c==='accepted')window.auraAnalytics();})();
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a,button');if(!a||!window.__auraGA)return;
var h=a.getAttribute('href')||'',t=(a.textContent||'').trim();
if(h.indexOf('tel:')===0)gtag('event','call_click');
else if(h.indexOf('mailto:')===0)gtag('event','email_click');
else if(/calendly/.test(h)||/book a date|book now/i.test(t))gtag('event','booking_intent',{link_text:t.slice(0,40)});
else if(/instagram\\.com/.test(h))gtag('event','instagram_click');},true);<\/script>`;

const head=(title,desc,path='')=>`<!DOCTYPE html><html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover">
<title>${title}</title><meta name="description" content="${desc}">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="256x256" href="/favicon.png">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#16120F">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Aura Films">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}images/wed-3.jpg">
<meta property="og:locale" content="en_CA">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="${SITE}images/wed-3.jpg">
<link rel="preload" href="/redesign/fonts/clash-display-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/redesign/fonts/playfair-display-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/redesign/aura.min.css?v=${V('aura.css')}">${CALENDLY?`<link rel="preconnect" href="https://assets.calendly.com"><link rel="dns-prefetch" href="https://calendly.com">`:''}${HCAPTCHA?`<script src="https://js.hcaptcha.com/1/api.js" async defer></script>`:''}<script>window.AURA_CALENDLY=${JSON.stringify(CALENDLY)};</script>${analytics}</head><body><a href="#main" class="skip-link">Skip to content</a><div class="progress" id="progress" aria-hidden="true"></div><div class="pt" id="pt" aria-hidden="true"></div>`;

/* ── nav ── */
const nav=(active)=>{const L=[['/','Home'],['/gallery','Gallery'],['/seasonal','Seasonal'],['/about','About'],['/investment','Investment']];
return `<nav class="nav" id="nav" aria-label="Primary"><div class="nav-inner">
<a href="/" class="brand" aria-label="Aura Films, home"><img class="mk mk-on-dark" src="/images/aura-mark-light.png" alt="" width="1539" height="668"><img class="mk mk-on-light" src="/images/aura-mark-dark.png" alt="" width="1539" height="668"></a>
<div class="nav-links">${L.map(([h,t])=>`<a href="${h}" class="nav-link${active===t?' active':''}"${active===t?' aria-current="page"':''}>${t}</a>`).join('')}</div>
<a href="/about#contact" class="nav-cta">Book a date</a>
<button class="burger" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><span></span><span></span></button>
</div></nav>
<div class="drawer" id="drawer">${L.map(([h,t])=>`<a href="${h}" class="drawer-link">${t}</a>`).join('')}<a href="/about#contact" class="btn btn-solid drawer-cta">Book a date ${arrow}</a>
<p class="drawer-meta"><a href="mailto:itsaurafilms@gmail.com">itsaurafilms@gmail.com</a><a href="tel:+13439894546">343 989 4546</a></p></div>`;};

/* ── footer ── */
const footer=`<footer class="footer"><div class="container">
<div class="foot-cta"><h2 class="h-xl">Got a date in mind? <em>Let’s talk.</em></h2><a class="btn btn-solid" href="/about#contact">Book a date ${arrow}</a></div>
<div class="foot-grid">
<div class="foot-brand"><img class="mk mk-on-dark" src="/images/aura-mark-light.png" alt="" width="1539" height="668" loading="lazy"><img class="mk mk-on-light" src="/images/aura-mark-dark.png" alt="" width="1539" height="668" loading="lazy">
<p>A photography studio in Kingston, Ontario. We shoot weddings, portraits, families and the occasional building, anywhere in the province.</p></div>
<div class="foot-col"><h3>Explore</h3><a href="/">Home</a><a href="/gallery">Gallery</a><a href="/seasonal">Seasonal minis</a><a href="/about">About</a><a href="/investment">Investment</a></div>
<div class="foot-col"><h3>Work</h3><a href="/weddings">Weddings</a><a href="/engagements">Engagements</a><a href="/portraits">Portraits</a><a href="/events">Events</a><a href="/family-maternity">Family &amp; Maternity</a><a href="/gallery#architecture">Architecture</a><a href="/faq">Questions</a></div><div class="foot-col"><h3>Across Ontario</h3><a href="/gananoque">Gananoque</a><a href="/napanee">Napanee</a><a href="/brockville">Brockville</a><a href="/belleville">Belleville</a><a href="/prince-edward-county">Prince Edward County</a><a href="/ottawa">Ottawa</a></div>
<div class="foot-col"><h3>Reach us</h3><a href="mailto:itsaurafilms@gmail.com">itsaurafilms@gmail.com</a><a href="tel:+13439894546">343 989 4546</a><a href="https://www.instagram.com/aura.filmsca/" target="_blank" rel="noopener">Instagram, @aura.filmsca</a><a href="https://www.google.com/maps/search/?api=1&amp;query=Kingston%2C+Ontario%2C+Canada" target="_blank" rel="noopener">Kingston, Ontario</a></div>
</div>
<div class="foot-bot"><p>© ${new Date().getFullYear()} Aura Films. All rights reserved. <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms &amp; Conditions</a> · <a href="/cookie">Cookie Policy</a> · <a href="/refund">Refund Policy</a> · <a href="/accessibility">Accessibility</a></p>
<p class="foot-legal-id">Aura Films is a sole proprietorship operated by Albin, based in Kingston, Ontario, Canada. Contact <a href="mailto:itsaurafilms@gmail.com">itsaurafilms@gmail.com</a> · <a href="tel:+13439894546">343&nbsp;989&nbsp;4546</a>.</p>
<p>Design &amp; SEO by <a href="https://joel-marketing-portfolio.joelvarghese.workers.dev" target="_blank" rel="noopener">Joel Varghese</a></p></div>
</div></footer>`;

const lightbox=`<div class="lb" id="lb" role="dialog" aria-modal="true" aria-label="Photograph viewer"><button class="lb-btn lb-close" id="lbClose" type="button" aria-label="Close">&times;</button>
<button class="lb-btn lb-prev" id="lbPrev" type="button" aria-label="Previous photograph">${chevL}</button>
<span class="lb-wrap"><img id="lbImg" alt=""></span><button class="lb-btn lb-next" id="lbNext" type="button" aria-label="Next photograph">${chevR}</button></div>`;
const toTop=`<button class="totop" id="toTop" type="button" aria-label="Back to top"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>`;
const cookieNotice=`<div class="cookie-notice" id="cookieNotice" role="region" aria-label="Cookie notice" hidden>
<div class="cookie-inner"><p>We use essential cookies to run the site. Say yes and we also use Google Analytics to count visits and see which pages get read &mdash; never advertising, never cross-site tracking. Choose &ldquo;Only essential&rdquo; and no analytics loads at all. Details in our <a href="/cookie">Cookie Policy</a>.</p>
<div class="cookie-btns"><button type="button" class="btn btn-gold ck-accept" id="ckAccept">Got it</button><button type="button" class="btn btn-line ck-min" id="ckMin">Only essential</button></div></div></div>
<script>(function(){try{var K='aura_cookie_choice',n=document.getElementById('cookieNotice');if(!n)return;var stored=null;try{stored=localStorage.getItem(K);}catch(e){}if(!stored){n.hidden=false;}
function set(v){try{localStorage.setItem(K,v);}catch(e){}n.hidden=true;}
var a=document.getElementById('ckAccept'),m=document.getElementById('ckMin');
if(a)a.addEventListener('click',function(){set('accepted');if(window.auraAnalytics)window.auraAnalytics();});
if(m)m.addEventListener('click',function(){window.__AURA_ESSENTIAL_ONLY=true;set('essential');});
}catch(e){}})();</script>`;

const mcta=`<nav class="mcta" aria-label="Quick contact"><a href="tel:+13439894546">Call</a><a class="p" href="/about#contact">Book a date</a></nav>`;
const foot=(extra='')=>footer+toTop+mcta+extra+offer+cookieNotice+`<script src="/redesign/vendor/gsap.min.js?v=3.12.5" defer></script><script src="/redesign/vendor/ScrollTrigger.min.js?v=3.12.5" defer></script><script src="/redesign/vendor/lenis.min.js?v=1.1.20" defer></script><script src="/redesign/aura.min.js?v=${V('aura.js')}" defer></script></body></html>`;

/* ── testimonials carousel ── */
const testimonials=[
 {img:'IMG_9548.JPG.jpeg',pos:'50% 28%',nm:'Jenita & Stephin',role:'Wedding · Kingston',quote:'Aura Films captured our wedding beautifully. Every photo tells a story and the emotions feel so real. We could not be happier with the results.'},
 {img:'_DSC7798.jpeg',pos:'50% 22%',nm:'Shyvy & Eldoh',role:'Maternity · Kingston',quote:'Our maternity session was pure magic. They captured such tender, intimate moments, the kind we will treasure forever as our family grows.'},
 {img:'IMG_3431.JPG.jpeg',pos:'59% 43%',nm:'Sara',role:'Portrait Session · Kingston',quote:'Aura Films made my portrait session effortless. They have a gift for catching the real you in one quiet frame. I have never felt more myself in photos.'},
];
const carousel=`<div class="tcar reveal" id="tcar">
<div class="tcar-stage"><div class="tslide-track" id="tslideTrack">${testimonials.map((t,i)=>`<div class="tslide${i===0?' on':''}"><div class="tslide-img"><img src="${IMG}${t.img}" alt="${t.nm}" style="object-position:${t.pos}" loading="lazy"></div><div class="tslide-card"><div class="tnm">${t.nm.toUpperCase()}</div><div class="tstars">${star.repeat(5)}</div><p>${t.quote}</p><div class="trole">${t.role}</div></div></div>`).join('')}</div></div>
<div class="tcar-ctrl"><div class="tdots">${testimonials.map((_,i)=>`<button class="tdot${i===0?' on':''}" data-i="${i}" aria-label="Go to slide ${i+1}"></button>`).join('')}</div>
<div class="tarrows"><button class="tnav tprev" aria-label="Previous testimonial"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" width="26" height="26"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></button><button class="tnav tnext" aria-label="Next testimonial"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" width="26" height="26"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div></div>
</div>`;

/* ── contact form (Web3Forms + date picker + on-page thanks) ── */
const ACCESS_KEY='21c2f497-6482-4b89-899b-4653e72aefc1';
/* CASL: every request for email consent, and every marketing email, must name a postal address.
   Email sign-ups (the optional contact-form box and the first-session offer) stay switched off
   until MAIL_ADDR is set, e.g. 'PO Box 123, Kingston, ON K7L 0A0'. */
const MAIL_ADDR='';
const MARKETING=!!MAIL_ADDR;   /* newsletter opt-in: needs the postal address */
const CASL_ID='Aura Films (Albin), '+(MAIL_ADDR||'Kingston, Ontario')+', itsaurafilms@gmail.com';
/* ── first-session offer: email + explicit CASL consent, sent through Web3Forms ── */
const offer=`<div class="offer" id="offer" role="dialog" aria-modal="true" aria-labelledby="offerTitle" aria-describedby="offerLede" hidden>
<div class="offer-scrim" data-offer-close></div>
<div class="offer-card">
<button class="offer-x" type="button" aria-label="Close" data-offer-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
<figure class="offer-pic"><img src="/images/albin-new.jpg" alt="Albin, the photographer behind Aura Films, holding his camera in a sunflower field" width="1638" height="2048" loading="lazy"></figure>
<div class="offer-body">
<h2 class="offer-title" id="offerTitle">10% off your <em>first session.</em></h2>
<p class="offer-lede" id="offerLede">${MARKETING?`Join the Aura Films list and we’ll take 10% off your first booking. We write now and then, with new work and open dates.`:`Tell us where to send your code and we’ll take 10% off your first booking. One email, just the code, nothing else unless you ask.`}</p>
<form class="offer-form" id="offerForm" novalidate>
<input type="hidden" name="access_key" value="${ACCESS_KEY}">
<input type="hidden" name="subject" value="${MARKETING?'New subscriber: 10% first-session offer':'10% code requested'}">
<input type="hidden" name="from_name" value="Aura Films Website">
<input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off">
<label class="fl" for="of-email">Email</label>
<input class="fi" id="of-email" type="email" name="email" required maxlength="254" autocomplete="email" inputmode="email" placeholder="you@email.com">
<label class="consent" for="of-consent"><input type="checkbox" id="of-consent" name="${MARKETING?'marketing_consent':'code_consent'}" value="${MARKETING?'Yes, subscribed via the 10% offer':'Yes, send my 10% code'}" required> <span>${MARKETING?`Yes, email me offers and news from ${CASL_ID}. I can unsubscribe at any time.`:`Yes, email me my 10% code. Aura Films (Albin), Kingston, Ontario, itsaurafilms@gmail.com will use your address only to send the code, and will not add you to any mailing list.`} <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></span></label>
<p class="offer-err" id="offerErr" role="alert" hidden></p>
<button class="btn btn-solid offer-btn" id="offerBtn" type="submit">Claim 10% off ${arrow}</button>
<p class="offer-fine">For new clients on regular-priced sessions. One per client, not combinable with other offers.</p>
</form>
<div class="offer-done" id="offerDone" hidden tabindex="-1"><h3 class="offer-title">${MARKETING?`You’re on <em>the list.</em>`:`That’s <em>yours.</em>`}</h3><p>Your code is <b class="offer-code">AURA10</b>. Mention it when you book and we’ll take 10% off your first session. It’s on its way to your inbox too.</p><button class="btn btn-ghost" type="button" data-offer-close>Back to the site</button></div>
</div>
</div>
</div>`;
const contactForm=`<div class="cform-wrap">
<form class="cform" id="cform" action="https://api.web3forms.com/submit" method="POST">
<input type="hidden" name="access_key" value="${ACCESS_KEY}">
<input type="hidden" name="subject" value="New enquiry from the Aura Films website">
<input type="hidden" name="from_name" value="Aura Films Website">
<input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off">
<div><label class="fl" for="cf-name">Your Name</label><input class="fi" id="cf-name" name="name" required maxlength="100" placeholder="What should we call you?"></div>
<div><label class="fl" for="cf-email">Email</label><input class="fi" id="cf-email" type="email" name="email" required maxlength="254" placeholder="you@email.com"></div>
<div><label class="fl" for="cf-date">Event Date</label><input class="fi" id="cf-date" type="date" name="event_date"></div>
<div><label class="fl" for="cf-svc">Service</label><input class="fi" id="cf-svc" name="service" maxlength="120" placeholder="Wedding, portrait, maternity"></div>
<div class="full"><label class="fl" for="cf-msg">Tell us about your day</label><textarea class="fi" id="cf-msg" name="message" required maxlength="5000" placeholder="The date, the place, rough plans, anything you’re still unsure about."></textarea></div>
${HCAPTCHA?`<div class="full"><div class="h-captcha" data-sitekey="${HCAPTCHA}"></div></div>`:''}<p class="full cf-pitch-note">Selling a service? Please email us instead. This form is for bookings.</p><div class="full consent-row"><label class="consent" for="cf-consent"><input type="checkbox" id="cf-consent" name="privacy_consent" value="I agree" required> <span>I've read the <a href="privacy" target="_blank" rel="noopener">Privacy Policy</a> and consent to Aura Films storing the details I've entered so they can respond to my enquiry. <span aria-hidden="true">*</span></span></label></div>
${MARKETING?`<div class="full consent-row"><label class="consent" for="cf-marketing"><input type="checkbox" id="cf-marketing" name="marketing_optin" value="Yes, subscribe"> <span>Optional: email me occasional updates and offers from ${CASL_ID}. I can unsubscribe at any time.</span></label></div>`:''}
<div class="full"><button class="btn btn-dark" id="cf-btn" type="submit">Send Enquiry ${arrow}</button></div>
</form>
<div class="cform-thanks" id="cformThanks">
<div class="ct-ico"><svg viewBox="0 0 52 52" width="58" height="58" fill="none" stroke="currentColor" stroke-width="2"><circle cx="26" cy="26" r="24"/><path d="M16 27l7 7 13-14" stroke-width="2.4"/></svg></div>
<h3 class="serif">Thanks, we’ve got it.</h3>
<p>We’ll get back to you within 24 to 48 hours to talk about your session.</p>
</div></div>`;

/* ════════ CONTENT KEPT FROM THE LIVE SITE ════════ */
const GAL={
 weddings:['wed-1.jpg','std-01.jpg','wed-2.jpg','std-05.jpg','wed-3.jpg','std-02.jpg','wed-4.jpg','wed-5.jpg','wed-6.jpg','wed-7.jpg','wed-8.jpg','wed-9.jpg','wed-10.jpg','wed-11.jpg','wed-12.jpg','wed-13.jpg','_DSC8307.jpg','IMG_9548.JPG.jpeg','_DSC8637.jpg','_DSC8672.jpg','_DSC8231.jpg','_DSC8243.jpg','IMG_9356.JPG.jpeg','_DSC8034.jpg','_DSC8577.jpg','_DSC8016.jpg','_DSC8021.jpg','_DSC8238.jpg','_DSC8239.jpg','_DSC8241.jpg','IMG_9115.jpg','IMG_8926.JPG.jpeg','_DSC7542.jpg','_DSC7545.jpg','_DSC1460.jpg','_DSC1513.jpg','_DSC1655.jpg','_DSC1841.jpg','_DSC1894.jpg','_DSC2012.jpg','_DSC2024.jpg','std-03.jpg','std-04.jpg','std-09.jpg','std-06.jpg','std-10.jpg','std-07.jpg','std-11.jpg','std-08.jpg','std-12.jpg'],
 portraits:['por-snow-1.jpg','por-1.jpg','por-2.jpg','por-3.jpg','por-4.jpg','por-5.jpg','por-stairs-1.jpg','por-6.jpg','por-7.jpg','por-8.jpg','por-9.jpg','por-10.jpg','por-snow-trio.jpg','por-11.jpg','por-12.jpg','por-13.jpg','por-14.jpg','IMG_3431.JPG.jpeg','por-stairs-2.jpg','IMG_3432.JPG.jpeg','IMG_3437.JPG.jpeg','IMG_3438.JPG.jpeg','IMG_7777.JPG.jpeg','IMG_9906.JPG.jpeg','por-snow-2.jpg','IMG_9907.JPG.jpeg','_DSC8015.jpg','_DSC8049.jpg','_DSC8215.jpg'],
 family:['baby-1.jpg','baby-2.jpg','baby-3.jpg','baby-4.jpg','baby-5.jpg','baby-6.jpg','baby-7.jpg','baby-8.jpg','baby-9.jpg','baby-10.jpg','baby-11.jpg','baby-12.jpg','baby-13.jpg','baby-14.jpg','baby-15.jpg','baby-16.jpg','baby-17.jpg','baby-18.jpg','baby-19.jpg','_DSC7794.jpeg','_DSC7798.jpeg','_DSC7883.jpeg','_DSC1248.jpg','_DSC1267.jpg','_DSC1347.jpg','_DSC1351.jpg','_DSC1352.jpg','_DSC1487.jpg','_DSC1500.jpg','_DSC1534.jpg','IMG_8816.JPG.jpeg','IMG_8829.JPG.jpeg','_DSC2163.jpg','_DSC2175.jpg','_DSC2313.jpg','_DSC2394.jpg','_DSC2521.jpg','_DSC2571.jpg','_DSC2667.jpg','IMG_1265.jpg'],
 christmas:['xmas-01.jpg','xmas-02.jpg','xmas-03.jpg','xmas-04.jpg','xmas-05.jpg','xmas-06.jpg','xmas-07.jpg','xmas-08.jpg','xmas-09.jpg','xmas-10.jpg','xmas-11.jpg','xmas-12.jpg'],
 architecture:['arch-1.jpg','arch-2.jpg','arch-3.jpg','arch-4.jpg','arch-5.jpg','arch-6.jpg','arch-7.jpg','arch-8.jpg','arch-9.jpg'],
};
const LABELS={weddings:'Weddings',portraits:'Portraits',family:'Family & Maternity',christmas:'Christmas Minis',architecture:'Architecture'};
/* what is in the picture, for screen readers and image search; photos without an entry use the section name */
const GAL_ALT={
 'xmas-01.jpg':'A woman in a white faux-fur jacket laughs on the floor in front of a lit Christmas tree',
 'xmas-02.jpg':'A woman sits with her chin on her hands, Christmas lights glowing behind her',
 'xmas-03.jpg':'A woman in a plaid skirt hugs her white jacket and smiles beside a red and gold Christmas tree',
 'xmas-04.jpg':'A close portrait in soft red light, looking down, with Christmas lights blurred behind',
 'xmas-05.jpg':'A woman kneels to hang a red ornament on the Christmas tree beside a white fireplace',
 'xmas-06.jpg':'A woman smiles at the camera with a Christmas tree softly out of focus behind her',
 'xmas-07.jpg':'A woman smiles at a small disco ball she is holding up beside the Christmas tree',
 'xmas-08.jpg':'A woman leans in with a wide smile, warm Christmas lights behind her',
 'xmas-09.jpg':'A close portrait of a woman laughing and looking to one side by the Christmas tree',
 'xmas-10.jpg':'A woman tosses a red ornament into the air beside the Christmas tree',
 'xmas-11.jpg':'A black and white portrait of a woman lying on the floor, resting her cheek on her hand',
 'xmas-12.jpg':'A woman looks down and smiles, Christmas lights blurred into gold circles behind her',
};
/* Christmas would come out burgundy, the same as Family right above it, so it gets its own night-pine */
const CAT_T_SET={christmas:'18,46,42'};
const CAT_T={};for(const k of Object.keys(GAL)) CAT_T[k]=CAT_T_SET[k]||await catTone(k,GAL[k]);

const faqItems=[
 ['How do we book a date?','Send us your date and location through the form or by email. A signed agreement and a deposit hold the date, first come, first served.'],
 ['How much is the deposit?','A 30% non-refundable retainer secures your booking. The remaining balance is due on or before the day of the session.'],
 ['What is the turnaround time?','10 to 21 business days, depending on the package. Weddings also get a sneak peek within the first week.'],
 ['Do you travel?','Yes. Travel within 20 km is included, and a small fee applies past that. We shoot all over Kingston and Ontario.'],
 ['Do we get the raw files?','Galleries come as edited, high-resolution images. The unedited raw files are available as an add-on for $150.'],
 ['What if we need to reschedule?','You can reschedule once with reasonable notice. If weather rules out an outdoor shoot, moving it costs nothing.'],
];

const PKG={
Weddings:[
 ['Standard','Micro-wedding',1195,'+$195/hr extra',['Up to 3 hours coverage','150 edited photos','Online gallery + sneak peek','10 to 14 day delivery'],false],
 ['Most Popular','Full Ceremony',1895,'two photographers',['Up to 6 hours coverage · 2 photographers','300 edited photos','Engagement session included','Two looks / locations','7 to 10 day delivery'],true],
 ['Premium','Full Day',2695,'two photographers',['Up to 10 hours documentary coverage · 2 photographers','450 hand-graded photos','Engagement session included','Timeline planning and priority delivery'],false]],
Events:[
 ['Basic','Essentials',399,'+$120/hr extra',['Up to 2 hours','60 edited photos','Online gallery download','14 to 21 day turnaround'],false],
 ['Standard','Signature',665,'+$150/hr extra',['Up to 4 hours','120 edited photos','Gallery + social media kit','Sneak-peek gallery','10 to 14 day turnaround'],true],
 ['Premium','Elite',935,'+$175/hr extra',['Up to 6 hours · 2 photographers','200 edited photos','12 social-ready edits','Event highlights gallery','Priority 7-day delivery'],false]],
Family:[
 ['Mini','Quick Session',179,'30 min',['Up to 30 minutes','20 edited photos','Online gallery','7 to 10 day delivery'],false],
 ['Standard','Family Story',299,'1 hour',['Up to 1 hour','45 edited photos','One location','Gallery + print release'],false],
 ['Most Loved','The Experience',429,'session',['Up to 2 hours','70 edited photos','Two looks / locations','Maternity friendly','Priority delivery'],true]],
Architecture:[
 ['Half day','Half Day',750,'up to 4 hours on site',['Up to 4 hours on site','20 edited images','Straight verticals, true colour','One-year web and social licence'],false],
 ['Standard','Full Day',1400,'up to 8 hours on site',['Up to 8 hours on site','40 edited images','Advanced lighting and blending','One-year web, social and print licence'],true],
 ['Premium','Full Day + Extended Licence',1950,'wider usage rights',['Up to 8 hours on site','55 edited images','Twilight exterior set','Unlimited-term licence, advertising included'],false]],
Portraits:[
 ['Mini','Quick Shoot',85,'+$15 per extra 30 min',['Up to 30 minutes','15 edited photos','One look','Online gallery'],false],
 ['Standard','Portrait Hour',165,'+$15 per extra 30 min',['Up to 1 hour','30 edited photos','Two looks','Gallery + retouching'],true],
 ['Premium','Full Session',250,'+$15 per extra 30 min',['Up to 2 hours','55 edited photos','Multiple looks / locations','Editorial retouching'],false]],
};

const addons=[['Extra hour of coverage','$195'],['Second shooter for a wedding','$350'],['Engagement session','$325'],['Second location / travel','$50-100'],['Extra edited images (10)','$75'],['Printed photo set (20)','$60'],['Raw / unedited files','$150'],['Album &amp; prints','Custom'],['Rush delivery','$150']];



/* ════════ SHARED BLOCKS ════════ */
const esc=s=>String(s).replace(/&(?!amp;)/g,'&amp;');
const words=s=>s.split(' ').map(x=>x.startsWith('*')?`<em><span class="w">${x.replace(/\*/g,'')}</span></em>`:`<span class="w">${x}</span>`).join(' ');
const ratio=f=>DIMS[f]?DIMS[f][0]/DIMS[f][1]:0.67;
const pairStyle=(a,b)=>{const x=ratio(a),y=ratio(b);return ` style="--pc:${x.toFixed(3)}fr ${y.toFixed(3)}fr;--ps:${(x+y).toFixed(3)}"`;};
const plate=(f,alt,cap='',cls='')=>`<figure class="plate${cls?' '+cls:''}" data-c="${T(f)}"><div class="frame"><img src="images/${f}" alt="${alt}" loading="lazy"></div>${cap?`<figcaption>${cap}</figcaption>`:''}</figure>`;
const calBox=CALENDLY?`<div class="cal-embed" data-cal-embed="${CALENDLY}"><p class="cal-note">Prefer to pick a time now? Loading the calendar connects to Calendly, which may set its own cookies.</p><button type="button" class="btn btn-ghost cal-load">Open booking calendar ${arrow}</button></div>`:'';
const faqBlock=()=>`<section class="sec" id="faq" data-c="22,18,16"><div class="container narrow">
<h2 class="h-xl reveal">Common <em>questions.</em></h2>
<div class="faq">${faqItems.map(([q,a],i)=>`<div class="faq-item reveal"><button class="faq-q" id="fq${i}" type="button" aria-expanded="false" aria-controls="fa${i}">${q}<span class="pl" aria-hidden="true"></span></button><div class="faq-a" id="fa${i}" role="region" aria-labelledby="fq${i}"><p>${a}</p></div></div>`).join('')}</div>
</div></section>`;
const contactBlock=()=>`<section class="sec contact" id="contact" data-c="22,18,16"><div class="container"><div class="contact-grid">
<div class="contact-copy">
<h2 class="h-xl reveal">Tell us about <em>your day.</em></h2>
<p class="lede reveal">Send the date, the place and anything you already have in mind. We usually reply within 24 to 48 hours. If you’d rather talk, call or message us.</p>
<ul class="contact-list reveal">
<li><span>Email</span><a href="mailto:itsaurafilms@gmail.com">itsaurafilms@gmail.com</a></li>
<li><span>Phone</span><a href="tel:+13439894546">343 989 4546</a></li>
<li><span>Instagram</span><a href="https://www.instagram.com/aura.filmsca/" target="_blank" rel="noopener">@aura.filmsca</a></li>
<li><span>Based in</span><a href="https://www.google.com/maps/search/?api=1&amp;query=Kingston%2C+Ontario%2C+Canada" target="_blank" rel="noopener">Kingston, Ontario</a></li>
</ul>
<div class="reveal">${calBox}</div>
</div>
<div class="contact-panel reveal">${contactForm}</div>
</div></div></section>`;

/* ════════ HOME ════════ */
const DECK=[
 ['wed-4.jpg','Wedding · Kingston','A groom tucks a yellow flower behind his bride’s ear while she laughs'],
 ['por-8.jpg','Portrait · Kingston','A woman in a white embroidered saree and red bangles, smiling softly'],
 ['baby-1.jpg','Newborn · Kingston','A mother laughs down at her newborn while the father cradles the baby'],
 ['por-6.jpg','Portrait · Kingston','A woman in a mustard dupatta smiles among autumn trees'],
 ['arch-1.jpg','Architecture · Ontario','A two-storey home with a stone facade and white trim'],
 ['wed-8.jpg','Reception · Kingston','A couple feed each other cake in front of a red floral wall'],
 ['baby-6.jpg','Newborn · Kingston','A sleeping newborn wrapped in a turquoise blanket'],
];
const CHAPTERS=[
 {id:'weddings',title:'All of it, <em>start to finish.</em>',
  body:'From the first look to the last dance, plus everything in between that nobody planned. You’ll see a sneak peek within the first week and the full gallery in 10 to 21 days.',
  price:'From $1,195',link:'/gallery#weddings',cta:'See the weddings',
  lead:['wed-3.jpg','A couple exchange vows under a flower-covered arbour beside the lake'],
  pair:[['wed-1.jpg','A bride in a deep red saree leans on her groom under spring blossom'],['wed-11.jpg','A bride in white surrounded by her bridesmaids and flower girls']],
  more:[['wed-5.jpg','A couple hold hands and laugh together in a sunlit park'],['wed-6.jpg','A bride laughs with her bridesmaids in a garden']]},
 {id:'portraits',title:'Photos that look <em>like you.</em>',
  body:'Half an hour or a couple of hours, one outfit or a few. Mostly we walk and talk, and at some point you stop noticing the camera. That’s usually when the good ones happen.',
  price:'From $85',link:'/gallery#portraits',cta:'See the portraits',
  lead:['por-2.jpg','A woman in a black off-shoulder dress in front of summer greenery'],
  pair:[['por-3.jpg','A woman in a yellow floral dress sits among potted plants'],['por-5.jpg','A woman in a wide-brimmed hat stands in a field of sunflowers']],
  more:[['IMG_7777.JPG.jpeg','A woman in red stands among soft pink blossoms'],['por-10.jpg','A woman in a white cardigan and yellow dress beside a garden']]},
 {id:'family',title:'Bumps, babies and <em>busy toddlers.</em>',
  body:'Newborns sleep, toddlers run off, and we’re fine with both. We shoot plenty of the messy bits, because years from now the photo your kids ask about probably won’t be the tidy one.',
  price:'From $179',link:'/gallery#family',cta:'See family sessions',
  lead:['baby-16.jpg','Parents lean in close to their toddler, who wears red bows in her hair'],
  pair:[['baby-8.jpg','A toddler with a bow in her hair grins at the camera, in black and white'],['baby-9.jpg','An expecting couple smile together beside blue balloons']],
  more:[['baby-5.jpg','A newborn asleep in a soft white wrap, in black and white'],['baby-3.jpg','A newborn’s tiny hand wrapped around a parent’s fingers']]},
 {id:'architecture',title:'Homes, shot in <em>good light.</em>',
  body:'We photograph homes and spaces for how they feel at seven in the evening as well as how they measure. Verticals stay straight and colours stay accurate, and if the light isn’t right yet, we wait for it.',
  price:'From $750 a half day',link:'/gallery#architecture',cta:'See the architecture',
  lead:['arch-4.jpg','A home photographed straight on in soft, even light'],
  pair:[['arch-3.jpg','A bright kitchen with pendant lights and glass-front cabinets'],['arch-6.jpg','An exterior photographed straight on in soft daylight']],
  more:[['arch-2.jpg','An interior photographed by Aura Films'],['arch-7.jpg','A home photographed by Aura Films']]},
];
const rowStyle=fs=>` style="--pc:${fs.map(f=>ratio(f).toFixed(3)+'fr').join(' ')}"`;
const bento=(c,flip)=>{const r1=flip?[c.pair[0],c.lead]:[c.lead,c.pair[0]],r2=[c.pair[1],...(c.more||[])];
  return `<div class="bento">${[r1,r2].map(r=>`<div class="bento-row"${rowStyle(r.map(x=>x[0]))}>${r.map(x=>`<a class="plate-link" href="/gallery?photo=${encodeURIComponent(x[0])}#${c.id}">${plate(x[0],x[1])}</a>`).join('')}</div>`).join('')}</div>`;};
const chapter=(c,i)=>`<section class="ch${i%2?' ch--flip':''}" id="${c.id}" data-c="${T(c.lead[0])}"><div class="container">
<div class="ch-head">
<h2 class="h-xl reveal">${c.title}</h2>
<div class="ch-body reveal"><p>${c.body}</p><div class="ch-meta"><span class="price-pill">${c.price}</span><a class="txt-link" href="${c.link}">${c.cta} ${arrow}</a></div></div>
</div>
${bento(c,i%2===1)}
</div></section>`;
/* ════════ SEASONAL CALENDAR ════════
   The seasons stay on the site every year. A day takes requests until the day before it; once all of a
   season's days have passed, the season shows a "see you next year" note instead of its button. The build
   sets that state and the page scripts keep it current between builds, so nothing waits on a deploy.
   Clients name their own time. A day that is fully booked is listed under "full" in /slots.json. */
const MINI={mins:30,photos:20,people:4};
const SZ_PRICE={fall:85,holiday:100,snow:100};
const SZ_DAYS=[
 {key:'Fall Minis, Sat Nov 7',set:'fall',day:'Sat',date:'Nov 7',iso:'2026-11-07',sunset:'4:47 pm'},
 {key:'Fall Minis, Sun Nov 8',set:'fall',day:'Sun',date:'Nov 8',iso:'2026-11-08',sunset:'4:46 pm'},
 /* Holiday Minis have no set days: any December day the client picks, open through Dec 31 (thru:true keeps the last day open) */
 {key:'Holiday Minis, a December day that suits you',set:'holiday',day:'Any day',date:'this December',iso:'2026-12-31',thru:true,label:'A December day that suits you'},
 {key:'Snow Minis, Sat Jan 23',set:'snow',day:'Sat',date:'Jan 23',iso:'2027-01-23',sunset:'5:02 pm'},
 {key:'Snow Minis, Sun Jan 24',set:'snow',day:'Sun',date:'Jan 24',iso:'2027-01-24',sunset:'5:04 pm'},
];
const SZ_SEASON={
 fall:{name:'Fall Minis',theme:'fall',section:'fall',oops:'Oops, all slots are done for 2026!',back:'See you in 2027!',pill:'Done for 2026 · back next fall',chip:'Back in 2027'},
 holiday:{name:'Holiday Minis',theme:'winter',section:'winter',oops:'Oops, all holiday slots are done for 2026!',back:'See you next December!',pill:'Done for 2026 · back next December',chip:'Back next December'},
 snow:{name:'Snow Minis',theme:'winter',section:'winter',oops:'Oops, all slots are done for this winter!',back:'See you next winter!',pill:'Done for this winter · back next January',chip:'Back next winter'}};
const SZ_TODAY=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto'}).format(new Date());
const szOpen=d=>d.thru?d.iso>=SZ_TODAY:d.iso>SZ_TODAY;
const szSetOpen=set=>SZ_DAYS.some(d=>d.set===set&&szOpen(d));

/* the homepage strip names the next season still taking requests, and hides when there is none */
const SZ_NEXT=[
 {title:'Fall Minis',when:'Sat Nov 7 & Sun Nov 8',note:'The last golden weekend of the year',href:'/seasonal#fall',last:'2026-11-08'},
 {title:'Holiday Minis',when:'This December',note:'Any day this December, you pick',href:'/seasonal#winter',last:'2026-12-31',thru:true},
 {title:'Snow Minis',when:'Sat Jan 23 & Sun Jan 24',note:'Snow on the ground, 16 winters of 16',href:'/seasonal#winter',last:'2027-01-24'}];
const szStrip=()=>{const n=SZ_NEXT.find(x=>x.thru?x.last>=SZ_TODAY:x.last>SZ_TODAY),e=v=>(v||'').replace(/&/g,'&amp;');
return `<aside class="sz-strip" id="szStrip" aria-label="Seasonal mini sessions"${n?'':' hidden'}><div class="container">
<a class="sz-strip-in" href="/seasonal#book"><i class="sz-strip-dot" aria-hidden="true"></i><span class="sz-strip-k">${e(n&&n.title)}</span><span class="sz-strip-n">${e(n&&n.note)}</span><span class="sz-strip-go">Book now ${arrow}</span></a>
</div></aside>
<script>(function(){var el=document.getElementById('szStrip');if(!el)return;var L=${JSON.stringify(SZ_NEXT)};
var t=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto'}).format(new Date()),n=L.filter(function(x){return x.thru?x.last>=t:x.last>t;})[0];
if(!n){el.hidden=true;return;}var q=function(c){return el.querySelector(c);};
q('.sz-strip-k').textContent=n.title;q('.sz-strip-n').textContent=n.note;el.hidden=false;})();</script>`;};

const STEPS=[['Reach out','Tell us the date, where it is and what you most want to remember.'],['The shoot','A relaxed session, somewhere that means something to you. It’s your time, so it moves at your pace.'],['Your gallery','Every photo edited by hand and delivered in 10 to 21 days.']];
const TEASE=[['Portraits','Thirty minutes or a full session, in one outfit or several.',85,'pk-portraits'],['Family &amp; Maternity','Newborns, bumps and growing families.',179,'pk-family'],['Events &amp; Showers','Two hours to six, across Ontario.',399,'pk-events'],['Weddings','From a three-hour micro-wedding to a full documentary day.',1195,'pk-weddings'],['Architecture','Interiors and exteriors, by the half or full day.',750,'pk-architecture']];

const home=head('Aura Films, Wedding and Portrait Photography in Kingston','Aura Films is a Kingston photography studio for weddings, portraits, family and architecture. Every frame shot and hand-graded by Albin.','')+nav('Home')+`
<header class="hero" id="top" data-c="${T('aura-films-hero-poster.jpg')}">
<div class="hero-film" aria-hidden="true">
<video class="hero-film-v" id="heroFilm" muted loop playsinline preload="none" poster="/images/aura-films-hero-poster.jpg">
<source src="/images/aura-films-hero-1080p.mp4" type="video/mp4">
<source src="/images/aura-films-hero-1080p.webm" type="video/webm">
</video>
<span class="hero-film-scrim"></span>
</div>
<div class="container hero-grid">
<div class="hero-copy">
<h1 class="h-display"><span class="ln"><span>Photographs</span></span> <span class="ln"><span>that remember</span></span> <span class="ln"><span>how it <em>felt.</em></span></span></h1>
<p class="hero-sub reveal">Albin photographs weddings, portraits and families around Kingston, then edits every frame by hand. You get the day as it actually went, in a gallery you’ll keep going back to.</p>
<div class="hero-cta reveal"><a class="btn btn-solid" href="#contact">Book a date ${arrow}</a><a class="btn btn-ghost" href="/gallery">See the work</a></div>
</div>
<div class="deck-wrap reveal">
<div class="deck" id="deck" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Recent photographs. Use the arrow keys to browse.">
<div class="deck-3d">${DECK.map(([f,cap,alt],i)=>{const d=DIMS['c_'+f]||DIMS[f]||[2,3];return `<figure class="card" data-c="${T(f)}" data-cap="${cap}"><span class="card-media" style="--ar:${(d[0]/d[1]).toFixed(4)}"><img src="images/c_${f}" alt="${alt}"${i<2?'':' loading="lazy"'}></span></figure>`;}).join('')}</div>
</div>
</div>
</div>
<a class="hero-cue" href="#weddings" aria-label="Scroll to the work"><span class="hero-cue-line"></span>Scroll</a>
</header>

${szStrip()}
<section class="mani" data-c="22,18,16"><div class="container">
<p class="mani-text">${words('Aura Films started with a habit more than a plan: look at the light before lifting the camera. That attention carries through the whole shoot, into the small details that make a moment belong to someone, and into the edit, where every frame is finished by hand until it looks the way the moment *felt.*')}</p>
</div></section>

${CHAPTERS.map(chapter).join('')}
<section class="pocket" id="pocket" data-c="${T('aura-films-hero-poster.jpg')}"><div class="container">
<div class="pocket-copy">
<h2 class="h-xl reveal">A minute of <em>the work.</em></h2>
</div>
<div class="pocket-stage" aria-hidden="true">
<div class="phone" id="phoneMock">
<span class="phone-side phone-side--power" aria-hidden="true"></span><span class="phone-side phone-side--up" aria-hidden="true"></span><span class="phone-side phone-side--down" aria-hidden="true"></span>
<div class="phone-screen">
<video id="phoneFilm" muted loop playsinline preload="none" poster="/images/aura-films-hero-poster.jpg">
<source src="/images/aura-films-hero-720p.mp4" type="video/mp4">
</video>
<span class="phone-island" aria-hidden="true"></span>
</div>
</div>
</div>
</div></section>

<section class="sec" data-c="22,30,48"><div class="container">
<h2 class="h-xl reveal">How it <em>works.</em></h2>
<ol class="steps">${STEPS.map(([t,d],i)=>`<li class="step reveal"><span class="step-n">0${i+1}</span><h3 class="h-md">${t}</h3><p>${d}</p></li>`).join('')}</ol>
</div></section>

<section class="sec" data-c="${T(testimonials[0].img)}"><div class="container">
<h2 class="h-xl reveal">What our clients <em>said.</em></h2>
<div class="quotes">${testimonials.map(t=>`<figure class="quote reveal"><div class="quote-pic"><img src="images/${t.img}" alt="${t.nm}" loading="lazy"></div><blockquote><p>${t.quote}</p><footer><cite>${t.nm}</cite><span>${t.role}</span></footer></blockquote></figure>`).join('')}</div>
</div></section>

<section class="sec" data-c="48,32,24"><div class="container">
<div class="sec-head"><h2 class="h-xl reveal">The <em>investment.</em></h2><p class="lede reveal">Prices in Canadian dollars.</p></div>
<div class="tease">${TEASE.map(([n,d,p,id])=>`<a class="tease-row reveal" href="/investment#${id}"><h3 class="h-md">${n}</h3><p>${d}</p><span class="tease-price"><small>from</small>$${p.toLocaleString('en-CA')}</span><span class="tease-go" aria-hidden="true">${arrow}</span></a>`).join('')}</div>
</div></section>

${contactBlock()}
`+foot();

/* ════════ GALLERY ════════ */
function buildGallery(){
  const seen=new Set();
  const secs=Object.keys(GAL).map(cat=>{
    const files=GAL[cat].filter(f=>!seen.has(f)&&seen.add(f));
    return `<section class="gsec" id="${cat}" data-c="${CAT_T[cat]}"><div class="container">
<div class="ghead"><h2 class="h-xl reveal">${esc(LABELS[cat])}</h2></div>
<div class="gal-grid">${files.map(f=>`<figure class="gitem" data-full="images/${f}" tabindex="0" role="button" aria-label="Open ${esc(LABELS[cat])} photograph"><img src="images/${f}" alt="${esc(GAL_ALT[f]||LABELS[cat]+' by Aura Films')}" loading="lazy"></figure>`).join('')}</div>
</div></section>`;
  }).join('');
  return head('Wedding &amp; Portrait Photography Gallery, Kingston · Aura Films','Real weddings, portraits, family, Christmas minis and architecture photography from Kingston and across Ontario, shot and hand-edited by Albin of Aura Films.','gallery')+nav('Gallery')+`
<header class="phero" data-c="${T('wed-3.jpg')}"><div class="container">
<h1 class="h-display">The <em>gallery.</em></h1>
<p class="phero-sub reveal">Tap any photo to see it full size.</p>
</div></header>
<div class="jump-bar"><div class="container"><nav class="jump" aria-label="Gallery sections">${Object.keys(GAL).map(c=>`<a href="#${c}">${esc(LABELS[c])}</a>`).join('')}</nav></div></div>
${secs}`+foot(lightbox);
}

/* ════════ ABOUT ════════ */
const FACTS=[
 ['Based in','Kingston, Ontario'],
 ['What I shoot','Weddings, events, maternity, family, portraits and architecture'],
 ['Editing','Every frame, by hand, by me'],
 ['Our photographs','Real photographs from real sessions. No AI-generated images.'],
 ['Turnaround','10 to 21 days. Wedding sneak peeks arrive in the first week.'],
 ['Travel','Included within 20 km of Kingston'],
 ['Sessions from','$85'],
];
const STRIP=[
 ['wed-2.jpg','Ceremony','weddings','A couple exchange vows beneath a lakeside gazebo'],
 ['por-9.jpg','Portrait','portraits','A woman in a deep green gown stands in a summer garden'],
 ['baby-13.jpg','Newborn','family','A newborn asleep in a soft knit, in black and white'],
 ['wed-13.jpg','Ceremony','weddings','Hands meeting during the ring exchange'],
 ['IMG_9356.JPG.jpeg','Groom','weddings','A groom in a black suit on a bridge, in black and white'],
 ['wed-10.jpg','Wedding','weddings','A couple rest forehead to forehead in a spring park'],
 ['baby-15.jpg','Newborn','family','A newborn asleep on white bedding, in black and white'],
 ['arch-8.jpg','Architecture','architecture','A bathroom with a dark stone vanity and warm lighting'],
];
const about=head('About Albin, Kingston Photographer · Aura Films','Meet Albin, the Kingston photographer behind Aura Films, who shoots weddings, portraits and family sessions and edits every photo by hand.','about')+nav('About')+`
<header class="ab-hero" data-c="${T('albin-new.jpg')}"><div class="container ab-hero-grid">
<div class="ab-hero-copy">
<h1 class="h-display"><span class="ln"><span>Nice to</span></span> <span class="ln"><span><em>meet you.</em></span></span></h1>
<p class="phero-sub reveal">I’m Albin, the photographer behind Aura Films in Kingston. If you book with us, I’m the one behind the camera on the day and the one editing every photo afterwards.</p>
<div class="hero-cta reveal"><a class="btn btn-solid" href="#contact">Book a date ${arrow}</a><a class="btn btn-ghost" href="/gallery">See the work</a></div>
</div>
<figure class="ab-portrait"><div class="ab-mask"><img src="images/albin-new.jpg" alt="Albin, founder of Aura Films, holding a camera in a sunflower field"></div><figcaption>Albin, founder and photographer</figcaption></figure>
</div></header>

<section class="sec ab-story" data-c="${T('wed-5.jpg')}"><div class="container ab-story-grid">
<div class="ab-bio">
<h2 class="h-xl reveal">Why I <em>do this.</em></h2>
<div class="prose reveal">
<p>Aura Films began with a single camera and a conviction I still work by: a photograph should carry the feeling of a moment as faithfully as its details.</p>
<p>I photograph weddings, maternity, families and portraits, and I take on architectural commissions when a space asks to be seen properly. On every shoot I read the light first. My direction stays gentle, enough to put you at ease, so what the camera keeps is genuinely yours.</p>
<p>Every image is finished by my own hand. I grade toward warmth and a restrained, cinematic depth, and I stop well before a photograph begins to look like anyone other than you.</p>
</div>
</div>
<aside class="ab-facts reveal" aria-label="The short version"><h3 class="h-md">The short version</h3>
<dl>${FACTS.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
</aside>
</div></section>

<section class="strip" id="work" data-c="${T('wed-1.jpg')}">
<div class="container strip-head"><h2 class="h-xl reveal">Recent <em>work.</em></h2><p class="lede reveal">A few favourites. Tap any photo to see the full set.</p></div>
<div class="strip-view" tabindex="0" aria-label="Recent photographs, scroll sideways"><div class="strip-track">${STRIP.map(([f,l,cat,alt])=>`<a class="strip-card" href="/gallery?photo=${encodeURIComponent(f)}#${cat}"><img src="images/${f}" alt="${alt}"><span class="strip-tag">${l}</span></a>`).join('')}</div></div>
</section>

${faqBlock()}
${contactBlock()}
`+foot();

/* ════════ INVESTMENT ════════ */
const PKINFO={
 Weddings:['pk-weddings','wed-9.jpg','A groom kisses his bride beneath a leafy tree','From a three-hour micro-wedding to a full documentary day, with an engagement session in the larger packages.','wed-12.jpg','wed-10.jpg'],
 Events:['pk-events','baby-12.jpg','An expecting mother at her baby shower among blue balloons','Showers, birthdays and the parties in between.','wed-6.jpg','_DSC8672.jpg'],
 Family:['pk-family','baby-2.jpg','Parents hold their newborn close','Newborns, bumps and growing families, with a maternity-friendly option.','baby-13.jpg','baby-15.jpg'],
 Architecture:['pk-architecture','arch-9.jpg','A kitchen with stainless appliances and warm wood cabinets','Interiors and exteriors photographed for how a space feels, charged by the day plus a usage licence.','arch-5.jpg','arch-8.jpg'],
 Portraits:['pk-portraits','por-11.jpg','A woman in a lavender top stands beneath autumn trees','From thirty minutes to a full session with editorial retouching.','por-12.jpg','por-7.jpg'],
};
const pkStack=k=>{const [,f,alt,,b1,b2]=PKINFO[k];return `<div class="pk-stack"><span class="pk-back pk-back--2" aria-hidden="true"><img src="images/${b2}" alt="" loading="lazy"></span><span class="pk-back pk-back--1" aria-hidden="true"><img src="images/${b1}" alt="" loading="lazy"></span>${plate(f,alt,'','plate--pk')}</div>`;};
const tier=([tag,name,price,add,feats,feat])=>`<article class="tier${feat?' tier--rec':''} reveal">${feat?'<span class="tier-tag">Recommended</span>':''}<h3 class="tier-name">${name}</h3><p class="tier-price"><span>$</span>${price.toLocaleString('en-CA')}</p><p class="tier-note">${add}</p><ul class="tier-list">${feats.map(x=>`<li>${tick}<span>${x}</span></li>`).join('')}</ul><a class="btn btn-ghost tier-btn" href="#contact">Enquire about ${name}</a></article>`;
const CHIPS=[['An assistant on bigger shoots','Weddings and events get a second pair of hands.'],['Edited by hand','We edit each photo on its own. No batch filters.'],['Quick turnaround','Sneak peeks within a week, full galleries in 10 to 21 days.'],['Clear pricing','Prices in CAD and valid for 30 days. A 30% retainer books your date.']];
const EXP=[['Consult','We talk through what you want and which moments matter most to you.'],['Plan','We sort out locations, timing and a shot list together.'],['Shoot','A relaxed day with clear direction.'],['Deliver','You get a gallery edited by hand.']];

const investment=head('Photography Prices in Kingston, ON · Aura Films','Published photography prices in Kingston: weddings from $1,195, events from $399, family from $179, portraits from $85. Every package, in CAD.','investment')+nav('Investment')+`
<header class="phero" data-c="${T('wed-1.jpg')}"><div class="container">
<h1 class="h-display">The <em>investment.</em></h1>
<p class="phero-sub reveal">Every package and price is listed here, from a thirty-minute portrait to a full wedding day.</p>
<div class="chips">${CHIPS.map(([b,t])=>`<div class="chip reveal">${tick}<p><b>${b}.</b> ${t}</p></div>`).join('')}</div>
</div></header>
<div class="jump-bar"><div class="container"><nav class="jump" aria-label="Package categories">${Object.keys(PKG).map(k=>`<a href="#${PKINFO[k][0]}">${k}</a>`).join('')}<a href="/seasonal">Seasonal minis</a></nav></div></div>
${Object.entries(PKG).map(([k,arr],i)=>`<section class="pk${i%2?' pk--flip':''}" id="${PKINFO[k][0]}" data-c="${T(PKINFO[k][1])}"><div class="container">
<div class="pk-head"><div class="pk-copy"><h2 class="h-xl reveal">${k}</h2><p class="lede reveal">${PKINFO[k][3]}</p></div>${pkStack(k)}</div>
<div class="tiers">${arr.map(tier).join('')}</div>
</div></section>`).join('')}

<section class="sec" data-c="48,32,24"><div class="container split">
<div><h2 class="h-xl reveal">Add-ons and <em>the fine print.</em></h2>
<p class="lede reveal">Prices are in Canadian dollars and hold for 30 days from your enquiry. A 30% non-refundable retainer confirms the booking. Travel within 20 km of Kingston is included, and a small fee applies beyond that.</p></div>
<ul class="addons reveal">${addons.map(([n,p])=>`<li><span>${n}</span><b>${p}</b></li>`).join('')}</ul>
</div></section>

<section class="sec" data-c="22,30,48"><div class="container">
<h2 class="h-xl reveal">What to <em>expect.</em></h2>
<ol class="steps steps--4">${EXP.map(([t,d],i)=>`<li class="step reveal"><span class="step-n">0${i+1}</span><h3 class="h-md">${t}</h3><p>${d}</p></li>`).join('')}</ol>
</div></section>

${faqBlock()}
${contactBlock()}
`+foot();

/* ════════ SEASONAL ════════ */
/* A few set days a year, timed to the light and to the weather Kingston actually gets.
   Snow odds come from Environment and Climate Change Canada's daily snow-on-ground record for
   the Kingston Climate station (6104142), winters 2009-10 to 2025-26; 2012-13 has no snow data.
   Sunset times are from the NOAA algorithm (44.23N 76.49W), so clients can aim for golden hour. */
/* share of days with at least 1 cm of snow on the ground, in the week that starts on each date */
const SNOW_WEEKS=[['Nov 7',5],['Nov 14',8],['Nov 21',14],['Nov 28',22],['Dec 5',31],['Dec 12',46],['Dec 19',53],['Dec 26',53],['Jan 2',65],['Jan 9',71],['Jan 16',93],['Jan 23',100],['Jan 30',96],['Feb 6',84],['Feb 13',89],['Feb 20',84]];
const SZ_MARK={'Nov 7':'Fall','Dec 5':'Holiday','Dec 12':'','Dec 19':'','Dec 26':'','Jan 23':'Snow'};
const szDay=d=>d.thru?`<div class="sz-day sz-day--any${szOpen(d)?'':' is-past'}" data-iso="${d.iso}"><p class="sz-day-h"><b>You choose</b> the day<span class="sz-left" hidden></span></p><p class="sz-sun">Weekday or weekend, whatever works for your people.</p></div>`
 :`<div class="sz-day${szOpen(d)?'':' is-past'}" data-iso="${d.iso}"><p class="sz-day-h"><b>${d.day}</b> ${d.date}<span class="sz-left" hidden></span></p><p class="sz-sun">Sunset ${d.sunset}</p></div>`;
const szIncl=[`${MINI.mins} minutes, one location`,`${MINI.photos} photographs, edited by hand`,`Up to ${MINI.people} people`,'Online gallery within 10 days'];
const szCard=(o)=>{const set=o.days[0].set,open=szSetOpen(set),first=o.days.find(szOpen)||o.days[0];
return `<article class="sz-card reveal${o.cls?' '+o.cls:''}${open?'':' is-closed'}" data-set="${set}">
<div class="sz-card-top"><p class="sz-badge">${o.badge}</p><h3 class="sz-name">${o.name}</h3><p class="sz-when">${o.when}</p><p class="sz-done"${open?' hidden':''}>${SZ_SEASON[set].pill}</p></div>
<div class="sz-price"><p class="tier-price"><span>$</span>${SZ_PRICE[set]}</p><p class="tier-note">per session, everything below included</p></div>
<ul class="tier-list">${szIncl.map(x=>`<li>${tick}<span>${x}</span></li>`).join('')}</ul>
<div class="sz-days"${o.days.length===1?' style="grid-template-columns:1fr"':''}>${o.days.map(szDay).join('')}</div>
<p class="sz-rain">${o.weather}</p>${o.more?`<p class="sz-more"><a class="txt-link" href="${o.more[0]}">${o.more[1]} ${arrow}</a></p>`:''}
<a class="btn btn-solid sz-book" href="#book" data-session="${first.key}"${open?'':' hidden'}>Request a ${o.short} slot ${arrow}</a>
<button class="btn sz-book sz-book--closed" type="button" data-oops="${set}"${open?' hidden':''}>${SZ_SEASON[set].pill}</button>
</article>`;};
const szChart=`<figure class="sz-chart reveal" aria-labelledby="szChartCap">
<div class="sz-bars" role="img" aria-label="Chance of at least 1 cm of snow on the ground in Kingston, by week: about 5% in the week of Nov 7, between 31% and 53% through December, and 100% in the week of Jan 23.">${SNOW_WEEKS.map(([w,p])=>`<div class="sz-bar${w in SZ_MARK?' is-on':''}" style="--h:${Math.max(p,3)}%"><span class="sz-pct">${p}%</span><i></i><span class="sz-wk">${w}</span>${SZ_MARK[w]?`<b class="sz-flag">${SZ_MARK[w]}</b>`:''}</div>`).join('')}</div>
<figcaption id="szChartCap"><b>How often Kingston has snow on the ground, week by week.</b> Share of days with at least 1&nbsp;cm, from Environment and Climate Change Canada's daily records for the Kingston Climate station, sixteen winters from 2009 to 2026. In a typical year, the first day with snow on the ground has come around <b>November 21</b>.</figcaption>
</figure>`;
const SZ_FAQ=[
 {q:'How much is a mini session?', a:'$85 for the fall minis and $100 for the holiday and snow minis. Either way you get thirty minutes, twenty photographs edited by hand and up to four people. If you love more of the gallery, ten more edited photographs are $75.'},
 {q:'How do I book a slot?', a:'Pick a date in the form below and tell us the time that suits you. For Holiday Minis there are no set dates: any day in December works, so tell us the day you would like. The hour before sunset gives the softest light, but it is your call. We confirm by email within a day, with the payment details. Your time is held once it is paid, first come, first served.'},
 {q:'Where are the sessions?', a:'In and around Kingston. If there’s a place that means something to you, tell us when you book and we’ll talk it through. Either way, you’ll have the exact spot and parking details before your session.'},
 {q:'Will there be snow?', a:'For the January dates, almost certainly. In all sixteen winters with records since 2009, Kingston had snow on the ground every day of that week. In December, it is closer to a coin toss, which is why Holiday Minis are holiday sessions first and snow sessions only if the weather obliges.'},
 {q:'What if the weather is bad?', a:'If it rains, or Environment Canada issues a cold or freezing-rain warning for Kingston, we move your session to the weather date at the same time, free. For Holiday Minis, we pick another December day together. Ordinary cold is not a reason to move: dress for it and we keep the session moving.'},
 {q:'Can I bring more than four people, or a dog?', a:'Minis are built for up to four people. For a bigger group, book a regular family session. Ask about a dog when you book and we will tell you whether the location suits one.'},
 {q:'What if I cannot make it?', a:'You can hand your session to a friend. Mini sessions are not refundable, because each one holds time on a set day that we cannot resell at short notice.'},
 {q:'When do we get the photos?', a:'Within ten days, in an online gallery. If you want your holiday photos before Christmas, say so when you book and we will tell you honestly whether your day leaves enough time.'}];

/* ── a closed season says so kindly: fall leaves, acorns and pumpkins, or snow, pine and baubles ── */
const szWinterOpen=()=>szSetOpen('holiday')||szSetOpen('snow');
const SZ_DESC=szSetOpen('fall')
 ?'Fall, holiday and snow mini sessions in Kingston, Ontario: 30 minutes and 20 edited photos for up to 4 people. Nov 7–8, any day this December, and Jan 23–24.'
 :'Holiday minis any day this December and snow minis Jan 23–24 in Kingston, Ontario: 30 minutes, 20 edited photos, up to 4 people. Fall minis return in 2027.';
const szJump=()=>{const fo=szSetOpen('fall'),wo=szWinterOpen();
 const chip=(id,label,dates,open,set)=>open?`<a href="#${id}"><span>${label}</span><b>${dates}</b></a>`:`<a href="#${id}" class="is-closed" data-oops="${set}"><span>${label}</span><b>${SZ_SEASON[set].chip}</b></a>`;
 const f=chip('fall','Fall','Nov 7 &amp; 8',fo,'fall'),w=chip('winter','Winter',szSetOpen('holiday')?'This December · Jan 23 &amp; 24':'Jan 23 &amp; 24',wo,'snow');
 return `${szJump()}`;};
const szSelect=()=>{const GS='style="background:#16120F;color:#EDB57E;font-style:normal;font-weight:600"',OS='style="background:#16120F;color:#F6F1EA;font-weight:400"';
 return `<select class="fi" id="sz-session" name="session" required><option value="">Choose a date</option>${['holiday','snow','fall'].filter(szSetOpen).map(set=>
  `<optgroup label="${SZ_SEASON[set].name}" data-set="${set}" ${GS}>${SZ_DAYS.filter(d=>d.set===set&&szOpen(d)).map(d=>`<option value="${d.key}" data-set="${d.set}" data-iso="${d.iso}"${d.thru?' data-any':''} ${OS}>${d.label||d.day+', '+d.date}</option>`).join('')}</optgroup>`).join('')}</select>`;};
const SZ_MAPLE='M0,-48 L7,-30 L21,-37 L17,-14 L39,-21 L31,-4 L45,1 L22,12 L27,26 L6,18 L3,40 L-3,40 L-6,18 L-27,26 L-22,12 L-45,1 L-31,-4 L-39,-21 L-17,-14 L-21,-37 L-7,-30 Z';
const SZ_OAK='M0,-42 C9,-38 3,-28 13,-24 C23,-20 11,-10 19,-4 C27,2 13,10 17,18 C21,28 6,28 4,38 L-4,38 C-6,28 -21,28 -17,18 C-13,10 -27,2 -19,-4 C-11,-10 -23,-20 -13,-24 C-3,-28 -9,-38 0,-42 Z';
const szLeaf=(x,y,r,s,c,k)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="${k==='o'?SZ_OAK:SZ_MAPLE}" fill="${c}"/><path d="M0,${k==='o'?-30:-34} L0,${k==='o'?50:54}" stroke="rgba(60,20,5,.35)" stroke-width="2.4" stroke-linecap="round"/></g>`;
const szAcorn=(x,y,r,s)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><ellipse cx="0" cy="9" rx="11" ry="14" fill="#b0743a"/><ellipse cx="-4" cy="5" rx="3" ry="6" fill="#d39a5c" opacity=".7"/><path d="M-14,-1 Q0,-16 14,-1 Q0,5 -14,-1 Z" fill="#5c3a1e"/><rect x="-1.6" y="-17" width="3.2" height="8" rx="1.6" fill="#5c3a1e"/></g>`;
const szPumpkin=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M2,-24 C4,-34 10,-38 14,-36" stroke="#4d6b2e" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="-17" cy="0" rx="19" ry="23" fill="#c9661f"/><ellipse cx="17" cy="0" rx="19" ry="23" fill="#c9661f"/><ellipse cx="0" cy="0" rx="19" ry="25" fill="#e5832e"/><path d="M-7,-22 Q-2,0 -7,24 M7,-22 Q2,0 7,24" stroke="#b55a1c" stroke-width="2" fill="none"/><ellipse cx="-6" cy="-10" rx="4" ry="8" fill="#f6a65a" opacity=".55"/><path d="M8,-28 C18,-36 26,-30 24,-24 C18,-26 12,-24 8,-28 Z" fill="#5f8a36"/></g>`;
const szArtFall=()=>`<div class="sz-art sz-art--fall" aria-hidden="true"><svg viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice">
<g opacity=".06">${szLeaf(300,215,8,3.4,'#fff')}</g>
${szLeaf(48,52,-28,1.05,'#e0782f')}${szLeaf(120,20,18,.62,'#c2452a','o')}${szLeaf(18,150,40,.58,'#f0a640')}
${szLeaf(552,58,32,1,'#d1562a')}${szLeaf(486,22,-12,.6,'#e9a03b','o')}${szLeaf(588,158,-36,.56,'#b8401f')}
${szLeaf(285,434,22,.5,'#e0782f','o')}${szLeaf(452,436,-30,.62,'#c2452a')}
${szPumpkin(66,404,1.35)}${szPumpkin(150,420,.92)}${szPumpkin(536,402,1.18)}
${szAcorn(212,418,-20,1)}${szAcorn(236,428,25,.85)}${szAcorn(392,424,10,.95)}
</svg>${[['8%',9,-1,'#e0782f','m',40,280],['22%',11,-6,'#f0a640','o',-30,-220],['47%',10,-3,'#c2452a','m',50,320],['68%',12,-8,'#e9a03b','m',-40,-260],['84%',9.5,-4,'#d1562a','o',30,240],['35%',13,-10,'#f0a640','m',-20,300]]
 .map(([l,d,dl,c,k,x,r])=>`<svg class="sz-drop" style="left:${l};--dur:${d}s;--dl:${dl}s;--dx:${x}px;--dr:${r}deg" viewBox="-50 -50 100 100" width="${k==='o'?20:24}" height="${k==='o'?20:24}"><path d="${k==='o'?SZ_OAK:SZ_MAPLE}" fill="${c}"/></svg>`).join('')}</div>`;
const szFlake=(x,y,s,o)=>{let d='';for(let i=0;i<6;i++){const a=i*Math.PI/3,p=(r,t)=>`${(r*Math.cos(a+t)).toFixed(1)},${(r*Math.sin(a+t)).toFixed(1)}`;d+=`M0,0L${p(30,0)}M${p(17,0)}L${p(25,.5)}M${p(17,0)}L${p(25,-.5)}`;}
 return `<path d="${d}" stroke="#EAF6FC" stroke-width="3" stroke-linecap="round" fill="none" opacity="${o}" transform="translate(${x} ${y}) scale(${s})"/>`;};
const szPine=(x,y,r,s)=>{const C=['#1f5a3a','#2b7049','#17442c','#245f3f'];let n='';
 for(let i=1;i<=14;i++){const px=i*12;for(const sd of [-1,1])for(const off of [.95,.55]){const a=sd*off,L=34-i*1.1;n+=`<line x1="${px}" y1="0" x2="${(px+L*Math.cos(a)).toFixed(1)}" y2="${(L*Math.sin(a)).toFixed(1)}" stroke="${C[(i+(sd>0?1:0))%4]}" stroke-width="4.5" stroke-linecap="round"/>`;}}
 return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><line x1="0" y1="0" x2="176" y2="0" stroke="#4a3322" stroke-width="5" stroke-linecap="round"/>${n}</g>`;};
const szBauble=(x,y,c,len)=>`<g transform="translate(${x} ${y})"><line x1="0" y1="${-len}" x2="0" y2="-20" stroke="#cdb57a" stroke-width="1.5"/><rect x="-6" y="-24" width="12" height="8" rx="2" fill="#c9a24a"/><circle r="19" fill="url(#szB${c})"/><ellipse cx="-6" cy="-7" rx="5" ry="4" fill="#fff" opacity=".5"/></g>`;
const szArtWinter=()=>`<div class="sz-art sz-art--winter" aria-hidden="true"><svg viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice"><defs>
<radialGradient id="szBr" cx=".35" cy=".35"><stop offset="0" stop-color="#ff6b6b"/><stop offset="1" stop-color="#a3122c"/></radialGradient>
<radialGradient id="szBg" cx=".35" cy=".35"><stop offset="0" stop-color="#ffe29a"/><stop offset="1" stop-color="#b8862b"/></radialGradient>
<radialGradient id="szBb" cx=".35" cy=".35"><stop offset="0" stop-color="#d6f1ff"/><stop offset="1" stop-color="#3d7bb0"/></radialGradient></defs>
${szFlake(300,215,4.2,.05)}${szPine(-14,34,14,1.05)}${szPine(614,28,166,1.05)}
${szBauble(86,96,'r',60)}${szBauble(148,74,'g',40)}${szBauble(512,98,'b',62)}${szBauble(458,72,'r',38)}
${szFlake(300,58,.62,.5)}${szFlake(56,262,.55,.4)}${szFlake(560,268,.75,.5)}${szFlake(190,402,.5,.35)}${szFlake(420,396,.65,.45)}${szFlake(318,426,.4,.3)}${szFlake(92,404,.42,.28)}${szFlake(520,420,.5,.3)}
</svg>${[...Array(14)].map((_,i)=>`<i class="sz-drop sz-drop--snow" style="left:${(4+i*6.8).toFixed(1)}%;--dur:${7+(i*37%5)}s;--dl:${-((i*1.3)%8).toFixed(1)}s;--dx:${(i%2?1:-1)*(12+i*3)}px;--dr:0deg;width:${4+(i%3)*2}px;height:${4+(i%3)*2}px"></i>`).join('')}</div>`;
const szOops=`<div class="sz-oops" id="szOops" role="dialog" aria-modal="true" aria-labelledby="szOopsT" aria-describedby="szOopsB" data-theme="fall" hidden>
<div class="sz-oops-scrim" data-oops-close></div>
<div class="sz-oops-card">${szArtFall()}${szArtWinter()}
<button class="sz-oops-x" type="button" aria-label="Close" data-oops-close><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
<p class="sz-oops-k" id="szOopsK">Fall Minis</p>
<h2 class="sz-oops-t" id="szOopsT">Oops, all slots are done for 2026!</h2>
<p class="sz-oops-b" id="szOopsB">See you in 2027!</p>
<div class="sz-oops-cta"><a class="btn btn-solid" id="szOopsGo" href="#winter"><span>See the Holiday Minis</span> ${arrow}</a><button class="btn btn-ghost" type="button" data-oops-close>Close</button></div>
</div></div>`;
const szFallSec=()=>`<section class="sz-season${szSetOpen('fall')?'':' is-closed'}" id="fall" data-season="fall" data-c="${T('_DSC1460.jpg')}"><div class="container">
<div class="sz-head">
<div class="sz-copy">
<p class="sz-status${szSetOpen('fall')?'':' sz-status--done'} reveal" data-status="fall"><i aria-hidden="true"></i> <span>${szSetOpen('fall')?'Final weekend of the season':SZ_SEASON.fall.pill}</span></p>
<h2 class="h-xl reveal">Fall <em>Minis.</em></h2>
<p class="lede reveal">By November the maples are mostly done, so the last weekend of fall is about what stays: golden grass, oak leaves that hang on, low sun and knitwear. Two days, and then fall is over until next year.</p>
</div>
<div class="sz-pair reveal"><figure><img src="images/_DSC1460.jpg" alt="A woman rides piggyback on her partner in an autumn wood" loading="lazy"></figure><figure><img src="images/_DSC1841.jpg" alt="A couple in pumpkin masks stand in fallen leaves" loading="lazy"></figure></div>
</div>
<div class="sz-cards sz-cards--one">${szCard({name:'Last of the Fall',short:'fall',badge:'Fall Minis',when:'Saturday November 7 and Sunday November 8, 2026',days:SZ_DAYS.filter(d=>d.set==='fall'),weather:'<b>Weather date:</b> Saturday November 14, same time.'})}</div>
</div></section>`;
const szWinterSec=()=>`<section class="sz-season sz-season--winter${szWinterOpen()?'':' is-closed'}" id="winter" data-season="winter" data-c="24,30,40"><div class="container">
<div class="sz-head">
<div class="sz-copy">
<p class="sz-status sz-status--cool${szWinterOpen()?'':' sz-status--done'} reveal" data-status="winter"><i aria-hidden="true"></i> <span>${szSetOpen('holiday')?'Booking now for December and January':szSetOpen('snow')?'Booking now for January':SZ_SEASON.snow.pill}</span></p>
<h2 class="h-xl reveal">Winter <em>Minis.</em></h2>
<p class="lede reveal">We set the winter dates from Kingston's own snow records rather than a guess. The first snow on the ground usually comes in late November, and through mid-December it is a coin toss. By the fourth week of January it has been there every day, in every winter with records since 2009.</p>
</div>
${szChart}
</div>
<div class="sz-snow reveal">
<figure><img src="images/por-snow-trio.jpg" alt="Three close portraits of a woman with long dark hair against bare, frosted trees" loading="lazy"></figure>
<figure><img src="images/por-snow-1.jpg" alt="A woman in a plum knit dress stands on a snowy trail in a winter wood" loading="lazy"></figure>
<figure><img src="images/por-snow-2.jpg" alt="A woman in a plum sweater looks across a snowy wood, tucking her hair behind her ear" loading="lazy"></figure>
</div>
<div class="sz-cards">
${szCard({name:'Holiday Minis',short:'holiday',badge:'December only',when:'Any day this December. Tell us a day that suits you and we’ll confirm.',days:SZ_DAYS.filter(d=>d.set==='holiday'),weather:'<b>Weather:</b> if the day turns wet or icy, we pick another December day together. Snow is a bonus this month, not a promise. Galleries come back within ten days.',more:['/gallery#christmas','See a Christmas mini session'],cls:'sz-card--any'})}
${szCard({name:'Snow Minis',short:'snow',badge:'Snow on the ground, 16 winters of 16',when:'Saturday January 23 and Sunday January 24, 2027',days:SZ_DAYS.filter(d=>d.set==='snow'),weather:'<b>Weather date:</b> Saturday January 30, same time. Dress warm: January here averages −7&nbsp;°C.',cls:'sz-card--snow'})}
</div>
</div></section>`;
const seasonal=head('Seasonal Mini Sessions in Kingston, ON · Aura Films',SZ_DESC,'seasonal')+nav('Seasonal')+`
<main id="main" class="lp sz" data-c="${T('_DSC1655.jpg')}">
<header class="lp-top"><div class="container">
<div class="kicker reveal">Seasonal mini sessions · Kingston, Ontario</div>
<h1 class="h-display reveal">Thirty minutes, <em>made for the season.</em></h1>
<p class="lp-lede reveal">A few short seasons a year, timed to the light and the weather Kingston actually gets. Thirty minutes and twenty photographs edited by hand: $${SZ_PRICE.fall} in the fall, $${SZ_PRICE.snow} in winter.</p>
<nav class="sz-jump reveal" aria-label="Seasons on this page"><a href="#fall"><span>Fall</span><b>Nov 7 &amp; 8</b></a><a href="#winter"><span>Winter</span><b>${szSetOpen('holiday')?'This December · Jan 23 &amp; 24':'Jan 23 &amp; 24'}</b></a><a href="#book"><span>Booking</span><b>Request a slot</b></a></nav>
</div></header>
<div class="container"><div class="sz-trio reveal">
<figure><img src="images/_DSC1655.jpg" alt="A couple share a maple leaf among yellow autumn trees" loading="eager"></figure>
<figure><img src="images/IMG_9906.JPG.jpeg" alt="A man in a leather jacket stands among bare late-autumn trees" loading="eager"></figure>
<figure><img src="images/_DSC2521.jpg" alt="Parents in warm brown sweaters cuddle their newborn" loading="eager"></figure>
</div></div>


${szWinterOpen()&&!szSetOpen('fall')?szWinterSec()+'\n\n'+szFallSec():szFallSec()+'\n\n'+szWinterSec()}

<section class="sec sz-how" data-c="22,18,16"><div class="container">
<h2 class="h-xl reveal">How a mini <em>works.</em></h2>
<ol class="steps steps--4">${[['Request','Choose a date below and tell us the time that suits you. First come, first served.'],['Confirm','We reply within a day with payment details. Paid means the slot is yours.'],['Shoot','Thirty relaxed minutes with your people, at your pace.'],['Gallery','Twenty photographs, each edited by hand, in your online gallery within ten days.']].map(([t,d],i)=>`<li class="step reveal"><span class="step-n">0${i+1}</span><h3 class="h-md">${t}</h3><p>${d}</p></li>`).join('')}</ol>
</div></section>

<div class="container lp-body sz-faq">
<section class="lp-sec lp-faq reveal"><h2 class="h-md">Questions about the minis</h2>
<dl>${SZ_FAQ.map(f=>`<dt>${f.q}</dt><dd>${f.a}</dd>`).join('')}</dl></section>
</div>

<section class="sec contact sz-booking" id="book" data-c="22,18,16"><div class="container"><div class="contact-grid">
<div class="contact-copy">
<h2 class="h-xl reveal">Request <em>your slot.</em></h2>
<p class="lede reveal">Tell us the day and the time you want. We confirm by email within a day, and the slot is held once it is paid. Want a full session instead? <a href="/investment">See every package</a>.</p>
<ul class="contact-list reveal">
<li><span>Email</span><a href="mailto:itsaurafilms@gmail.com">itsaurafilms@gmail.com</a></li>
<li><span>Phone</span><a href="tel:+13439894546">343 989 4546</a></li>
<li><span>Instagram</span><a href="https://www.instagram.com/aura.filmsca/" target="_blank" rel="noopener">@aura.filmsca</a></li>
</ul>
</div>
<div class="contact-panel reveal"><div class="cform-wrap">
<form class="cform" id="cform" action="https://api.web3forms.com/submit" method="POST">
<input type="hidden" name="access_key" value="${ACCESS_KEY}">
<input type="hidden" name="subject" value="Seasonal mini session request">
<input type="hidden" name="from_name" value="Aura Films Website">
<input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off">
<div><label class="fl" for="sz-name">Your Name</label><input class="fi" id="sz-name" name="name" required maxlength="100" autocomplete="name" placeholder="What should we call you?"></div>
<div><label class="fl" for="sz-email">Email</label><input class="fi" id="sz-email" type="email" name="email" required maxlength="254" autocomplete="email" placeholder="you@email.com"></div>
<div><label class="fl" for="sz-session">Date</label>${szSelect()}</div>
<div><label class="fl" for="sz-time">Preferred time</label><input class="fi" id="sz-time" name="preferred_time" required maxlength="120" placeholder="e.g. 2:30 pm, or any time after lunch"></div>
<div><label class="fl" for="sz-people">How many people</label><select class="fi" id="sz-people" name="people" required>${[1,2,3,4].map(n=>`<option value="${n}"${n===2?' selected':''}>${n}</option>`).join('')}</select></div>
<div><label class="fl" for="sz-phone">Phone <span class="fl-opt">(optional)</span></label><input class="fi" id="sz-phone" type="tel" name="phone" maxlength="30" autocomplete="tel" placeholder="For day-of updates"></div>
<div class="full"><label class="fl" for="sz-msg">Anything we should know? <span class="fl-opt">(optional)</span></label><textarea class="fi" id="sz-msg" name="message" maxlength="5000" placeholder="Who is coming, a backup time, a dog, anything. For Holiday Minis, the December day you would like."></textarea></div>
<p class="full cf-pitch-note">Selling a service? Please email us instead. This form is for bookings.</p><div class="full consent-row"><label class="consent" for="sz-consent"><input type="checkbox" id="sz-consent" name="privacy_consent" value="I agree" required> <span>I've read the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a> and consent to Aura Films storing the details I've entered so they can respond to my request. <span aria-hidden="true">*</span></span></label></div>
<div class="full"><button class="btn btn-dark" id="cf-btn" type="submit">Request my slot ${arrow}</button></div>
</form>
<div class="cform-thanks" id="cformThanks">
<div class="ct-ico"><svg viewBox="0 0 52 52" width="58" height="58" fill="none" stroke="currentColor" stroke-width="2"><circle cx="26" cy="26" r="24"/><path d="M16 27l7 7 13-14" stroke-width="2.4"/></svg></div>
<h3 class="serif">Request received.</h3>
<p>We’ll confirm your slot by email within a day, with the payment details.</p>
</div></div></div>
</div></div></section>
</main>
${szOops}
<script>(function(){
var SZ=${JSON.stringify({days:SZ_DAYS.map(({key,set,iso,thru})=>thru?{key,set,iso,thru}:{key,set,iso}),seasons:SZ_SEASON})};
var today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto'}).format(new Date());
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var $=function(q,r){return (r||document).querySelector(q);},$$=function(q,r){return [].slice.call((r||document).querySelectorAll(q));};
var isOpen=function(d){return d.thru?d.iso>=today:d.iso>today;},setOpen=function(k){return SZ.days.some(function(d){return d.set===k&&isOpen(d);});};
var s=document.getElementById('sz-session');
/* 1. anything that has passed since the build closes now */
function sweep(){
 SZ.days.forEach(function(d){ if(isOpen(d)) return;
  $$('.sz-day[data-iso="'+d.iso+'"]').forEach(function(e){e.classList.add('is-past');});
  var o=s&&$('option[value="'+d.key+'"]',s); if(o){ if(s.value===d.key) s.value=''; var g0=o.parentNode; g0.removeChild(o); if(g0.tagName==='OPTGROUP'&&!g0.children.length) g0.parentNode.removeChild(g0);} });
 Object.keys(SZ.seasons).forEach(function(k){ if(setOpen(k)) return; var S=SZ.seasons[k];
  $$('.sz-card[data-set="'+k+'"]').forEach(function(c){ c.classList.add('is-closed');
   var a=$('a.sz-book',c),b=$('.sz-book--closed',c),p=$('.sz-done',c); if(a)a.hidden=true; if(b)b.hidden=false; if(p)p.hidden=false; });
  var g=s&&$('optgroup[data-set="'+k+'"]',s); if(g) g.parentNode.removeChild(g); });
 var fs=$('[data-status="fall"]'); if(fs&&!setOpen('fall')){ fs.classList.add('sz-status--done'); $('span',fs).textContent=SZ.seasons.fall.pill; }
 var ws=$('[data-status="winter"]'),h=setOpen('holiday'),n=setOpen('snow');
 if(ws){ $('span',ws).textContent=h?'Booking now for December and January':n?'Booking now for January':SZ.seasons.snow.pill; if(!h&&!n) ws.classList.add('sz-status--done'); }
 var wj=$('.sz-jump a[href="#winter"] b'); if(wj&&!h&&n) wj.textContent='Jan 23 & 24';
 [['#fall','fall',!setOpen('fall')],['#winter','snow',!h&&!n]].forEach(function(x){ var a=$('.sz-jump a[href="'+x[0]+'"]');
  if(a&&x[2]&&!a.hasAttribute('data-oops')){ a.classList.add('is-closed'); a.setAttribute('data-oops',x[1]); $('b',a).textContent=SZ.seasons[x[1]].chip; } });
}
/* 2. a button picks its date in the form; Holiday Minis have no set day, so the note asks for one */
var msg=document.getElementById('sz-msg'),msgL=msg&&$('label[for="sz-msg"]'),msgP=msg&&msg.placeholder,msgH=msgL&&msgL.innerHTML;
function askDay(){ if(!s||!msg) return; var o=s.options[s.selectedIndex],any=!!(o&&o.hasAttribute('data-any'));
 msg.placeholder=any?'The day you would like, and a second choice if you have one.':msgP; msgL.innerHTML=any?'Which December day suits you?':msgH; msg.required=any; }
if(s){ s.addEventListener('change',askDay); $$('[data-session]').forEach(function(a){ a.addEventListener('click',function(){ var v=a.getAttribute('data-session'),o=$('option[value="'+v+'"]',s); if(o&&!o.disabled){ s.value=v; askDay(); } }); }); }
/* 3. fully booked days, from /slots.json */
function mark(full){ full.forEach(function(iso){ var day=$('.sz-day[data-iso="'+iso+'"]'),lab=day&&$('.sz-left',day);
  if(day){ day.classList.add('is-full'); if(lab&&!day.classList.contains('is-past')){ lab.textContent='Full'; lab.hidden=false; } }
  var d=SZ.days.filter(function(x){return x.iso===iso;})[0],o=d&&s&&$('option[value="'+d.key+'"]',s); if(o){ o.disabled=true; o.textContent=d.day+', '+d.date+' · full'; if(s.value===d.key) s.value=''; } }); }
if(window.fetch) fetch('/slots.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(j){ if(j&&j.full&&j.full.length) mark(j.full); }).catch(function(){});
/* 4. a closed season answers with a kind note instead of a dead end */
var dlg=document.getElementById('szOops'),opener=null;
function show(k){ var S=SZ.seasons[k]; if(!dlg||!S) return; opener=document.activeElement;
 dlg.setAttribute('data-theme',S.theme); $('#szOopsK').textContent=S.name; $('#szOopsT').textContent=S.oops; $('#szOopsB').textContent=S.back;
 var nx=['holiday','snow','fall'].filter(function(x){return x!==k&&setOpen(x);})[0],go=$('#szOopsGo');
 if(nx&&SZ.seasons[nx].section!==S.section||nx&&k==='holiday'){ go.hidden=false; go.setAttribute('href','#'+SZ.seasons[nx].section); $('span',go).textContent='See the '+SZ.seasons[nx].name; } else go.hidden=true;
 dlg.hidden=false; document.documentElement.style.overflow='hidden'; if(window.auraLenis) window.auraLenis.stop();
 requestAnimationFrame(function(){ requestAnimationFrame(function(){ dlg.classList.add('is-open'); }); });
 setTimeout(function(){ var x=$('.sz-oops-x',dlg); if(x) x.focus({preventScroll:true}); },60); }
function hide(cb){ if(!dlg||dlg.hidden) return; dlg.classList.remove('is-open'); document.documentElement.style.overflow=''; if(window.auraLenis) window.auraLenis.start();
 setTimeout(function(){ dlg.hidden=true; if(cb) cb(); else if(opener&&opener.focus) opener.focus({preventScroll:true}); },reduce?0:380); }
document.addEventListener('click',function(e){ var c=e.target.closest&&e.target.closest('[data-oops]'); if(!c) return; e.preventDefault(); e.stopPropagation(); show(c.getAttribute('data-oops')); },true);
if(dlg){
 dlg.addEventListener('click',function(e){
  var go=e.target.closest('#szOopsGo');
  if(go){ e.preventDefault(); e.stopPropagation(); var el=document.getElementById(go.getAttribute('href').slice(1));
   hide(function(){ if(!el) return; if(window.auraLenis) window.auraLenis.scrollTo(el,{offset:-92}); else el.scrollIntoView({behavior:reduce?'auto':'smooth'}); }); return; }
  if(e.target.closest('[data-oops-close]')) hide(); },true);
 dlg.addEventListener('keydown',function(e){
  if(e.key==='Escape'){ e.preventDefault(); hide(); return; }
  if(e.key!=='Tab') return;
  var f=$$('button,a[href]',dlg).filter(function(x){return !x.hidden&&x.offsetParent!==null;}); if(!f.length) return;
  if(e.shiftKey&&document.activeElement===f[0]){ e.preventDefault(); f[f.length-1].focus(); }
  else if(!e.shiftKey&&document.activeElement===f[f.length-1]){ e.preventDefault(); f[0].focus(); } }); }
sweep();
/* arriving on a link to a closed season (an old post, a bookmark) shows the note too */
var hs=(location.hash||'').slice(1);
if(hs==='fall'&&!setOpen('fall')) setTimeout(function(){show('fall');},600);
else if(hs==='winter'&&!setOpen('holiday')&&!setOpen('snow')) setTimeout(function(){show('snow');},600);
addEventListener('hashchange',function(){ var x=(location.hash||'').slice(1);
 if(x==='fall'&&!setOpen('fall')) show('fall'); else if(x==='winter'&&!setOpen('holiday')&&!setOpen('snow')) show('snow'); });
})();</script>`+foot();

/* ════════ LEGAL ════════ */
const legalShell=(title,body)=>head(title+', Aura Films','Aura Films '+title.toLowerCase()+'.',title.split(/[ &]/)[0].toLowerCase())+nav('')+`<main class="legal"><div class="container" style="max-width:860px"><h1 class="serif">${title}</h1><p class="updated">Last updated · September 2026</p>${body}</div></main>`+foot();
const privacy=legalShell('Privacy Policy',`
<p><strong>Aura Films</strong> is a sole proprietorship operated by Albin, based in Kingston, Ontario, Canada ("we", "us", "our"), and is the party responsible for the personal information we hold about you. This policy explains what we collect, how we use it, and your rights under Canada's <strong>Personal Information Protection and Electronic Documents Act (PIPEDA)</strong> and applicable Ontario law. It should be read together with our <a href="cookie" style="color:var(--gold-ink);text-decoration:underline">Cookie Policy</a> and <a href="refund" style="color:var(--gold-ink);text-decoration:underline">Refund Policy</a>. By using our website or booking our services, you consent to the practices described here.</p>
<h2>1. Information We Collect</h2><ul>
<li><strong>Contact details</strong> you provide: name, email, phone, event date and location.</li>
<li><strong>Booking information:</strong> package choice, preferences, and correspondence.</li>
<li><strong>Images</strong> captured during your session.</li>
<li><strong>Technical data:</strong> like any website, our host (Cloudflare) processes standard technical information such as IP address and browser type to deliver the site and protect it from abuse.</li>
<li><strong>Analytics, only if you accept:</strong> if you accept our cookie notice, Google Analytics 4 records usage &mdash; pages viewed, how you arrived, approximate region, device type. It does not load unless you accept, Google shortens IP addresses before storing them, and we cannot identify you from it. No session recording, no advertising pixels, no cross-site tracking.</li></ul>
<h2>2. How We Use Your Information</h2><p>To respond to enquiries, prepare quotes and contracts, deliver your session and gallery, process payments, and improve our services. We do not sell your personal information.</p>
<h2>3. Consent</h2><p>We collect and use your information with your consent, which you may withdraw at any time by contacting us (subject to existing contractual obligations).</p><p>We only send marketing or promotional emails if you have <strong>expressly opted in</strong> (for example, by ticking an optional sign-up box on our website), in line with Canada's Anti-Spam Legislation (CASL). Enquiries you send us are not added to any marketing list. Every promotional email includes an unsubscribe link, and you can opt out at any time.</p>
<h2>4. Service Providers &amp; Disclosure</h2><p>We share information only with trusted service providers ("processors") needed to run our business and website, and only for that purpose. These currently include:</p>
<ul>
<li><strong>Web3Forms</strong> &mdash; delivers our contact-form and offer sign-up submissions to our inbox.</li>
<li><strong>Cloudflare</strong> &mdash; hosts the website and protects it from attacks; processes technical data such as IP addresses to do so.</li>
<li><strong>Calendly</strong> &mdash; powers optional online booking, and is loaded only if you choose to open the booking calendar.</li>

<li>Our email, cloud storage and online gallery providers, used to prepare and deliver your session.</li>
</ul>
<p>Some providers are located outside Canada (including in the United States), so your information may be processed abroad under that country's laws. We share only what is necessary, require providers to protect your data, and <strong>never sell</strong> your personal information. We may also disclose information where required by law.</p>
<h2>5. Image &amp; Portfolio Use</h2><p>We use images in which you can be identified for our portfolio, website or social media only with the permission you give in your booking agreement. Images of children are used only with a parent or guardian’s express written consent. You can withdraw permission at any time by emailing us, and we will stop any further use and remove the images from our website.</p>
<h2>6. Storage &amp; Retention</h2><p>Your gallery and files are stored securely and retained for a limited period after delivery (typically 12 months) unless a longer archive is agreed. We retain booking records as required for tax and legal purposes.</p>
<h2>7. Cookies &amp; Tracking</h2><p>We do <strong>not</strong> use advertising or marketing cookies, and we do not track you across other websites. Analytics cookies are used <strong>only if you accept them</strong> in our cookie notice. Otherwise the site uses only functional technologies: your cookie-notice choice is stored locally on your device, our fonts are hosted on our own website, and if you close our first-session offer we store a small reminder so it does not reappear, and the optional Calendly booking tool may set its own cookies <em>only</em> if you choose to open it. Full details, and how to control cookies, are in our <a href="cookie" style="color:var(--gold-ink);text-decoration:underline">Cookie Policy</a>.</p>
<h2>8. Your Rights</h2><p>You have the right to access the personal information we hold about you, request corrections, and ask that it be deleted where we are not legally required to keep it. Email <a href="mailto:itsaurafilms@gmail.com" style="color:var(--gold-ink);text-decoration:underline">itsaurafilms@gmail.com</a> to make a request.</p>
<p>If you are located in the <strong>EU or UK</strong>, you also have rights under the GDPR, including access, rectification, erasure, restriction, portability and objection. Our lawful bases for processing are your consent and the performance of our contract with you. You may lodge a complaint with your local data-protection authority. Canadian visitors may contact the Office of the Privacy Commissioner of Canada.</p>
<h2>9. Children</h2><p>Sessions involving minors are booked and consented to by a parent or guardian. Our website and its forms are intended for adults; we do not knowingly collect personal information online from children. If you believe a child has sent us information, contact us and we will delete it.</p>
<h2>10. Changes</h2><p>We may update this policy from time to time. The "last updated" date reflects the current version.</p>
<h2>11. Contact</h2><p>Questions? Reach us at <a href="mailto:itsaurafilms@gmail.com" style="color:var(--gold-ink);text-decoration:underline">itsaurafilms@gmail.com</a> or 343 989 4546, Kingston, Ontario.</p>`);
const terms=legalShell('Terms & Conditions',`
<p>These Terms govern photography services provided by Aura Films in Ontario, Canada. By paying a retainer or signing a booking agreement, you ("the Client") agree to these Terms.</p>
<h2>1. Booking &amp; Retainer</h2><p>A <strong>30% non-refundable retainer</strong> and a signed agreement are required to reserve your date. Dates are held on a first-come basis and are not guaranteed until both are received.</p>
<h2>2. Payment</h2><p>The remaining balance is due on or before the day of the session unless otherwise agreed in writing. Prices are quoted in Canadian dollars (CAD) and are valid for 30 days from the date of quotation.</p>
<h2>3. Cancellation &amp; Rescheduling</h2><p>The retainer is non-refundable on cancellation. Rescheduling is permitted once with reasonable notice, subject to availability. Weather-related rescheduling for outdoor sessions is accommodated at no additional charge. Full details, including what happens if we ever have to cancel, are set out in our <a href="refund" style="color:var(--gold-ink);text-decoration:underline">Refund &amp; Cancellation Policy</a>.</p>
<h2>4. Copyright &amp; Licence</h2><p>Aura Films retains <strong>copyright in all images</strong> under the Canadian <em>Copyright Act</em>. Upon final payment, the Client is granted a personal, non-exclusive licence to use delivered images for personal, non-commercial purposes (printing and sharing). Commercial use, resale, or licensing to third parties requires our written permission.</p>
<h2>5. Image Release</h2><p>Aura Films may use selected images for portfolio, marketing and social media only with the permission the Client gives in the booking agreement. Images of minors are used only with a parent or guardian’s express written consent. The Client may withdraw permission for future use at any time by written notice.</p>
<h2>6. Deliverables, Turnaround &amp; Authenticity</h2><p>Every image we deliver and publish is a photograph captured by Aura Films. We do not generate images with artificial intelligence or present generated imagery as photography; editing is limited to standard retouching, colour and finishing work. Edited galleries are delivered within the timeframe stated for your package (typically 10 to 21 business days). Aura Films delivers hand-graded, high-resolution images; unedited raw files are not included unless purchased as an add-on. The number of edited images stated per package is what is delivered; selection is at our professional discretion.</p>
<h2>7. Client Conduct &amp; Safety</h2><p>The Client agrees to provide a safe working environment. We reserve the right to end a session where the safety of our team or equipment is at risk, without refund.</p>
<h2>8. Force Majeure</h2><p>Aura Films is not liable for failure to perform due to events beyond our reasonable control (illness, extreme weather, equipment failure, emergencies). In such cases we will make reasonable efforts to reschedule or arrange a suitable substitute.</p>
<h2>9. Limitation of Liability</h2><p>In the unlikely event of loss or inability to deliver due to circumstances beyond our control, our total liability is limited to a refund of fees paid for the affected service. We are not liable for indirect or consequential losses.</p>
<h2>10. Privacy</h2><p>Personal information is handled in accordance with our <a href="privacy" style="color:var(--gold-ink);text-decoration:underline">Privacy Policy</a> and PIPEDA.</p>
<h2>11. If Something Goes Wrong</h2><p>If you are unhappy with any part of our service, please tell us in writing first at <a href="mailto:itsaurafilms@gmail.com" style="color:var(--gold-ink);text-decoration:underline">itsaurafilms@gmail.com</a>. We will reply within 5 business days and try to resolve it with you directly. If that does not settle matters, we are willing to attend mediation in Kingston, Ontario, with each side paying its own share of the mediator's fee. If it still cannot be resolved, either of us may take the matter to court. <strong>Nothing in this section takes away any right you have under Ontario or Canadian consumer-protection law, including your right to bring or join a court proceeding.</strong></p>
<h2>12. Governing Law</h2><p>These Terms are governed by the laws of the Province of Ontario and the federal laws of Canada applicable therein.</p>
<h2>13. Contact</h2><p><a href="mailto:itsaurafilms@gmail.com" style="color:var(--gold-ink);text-decoration:underline">itsaurafilms@gmail.com</a> · 343 989 4546 · Kingston, Ontario.</p>`);

const GI=`style="color:var(--gold-ink);text-decoration:underline"`;
const cookie=legalShell('Cookie Policy',`
<p>This Cookie Policy explains the cookies and similar technologies used on the Aura Films website, operated by Albin (a sole proprietorship in Kingston, Ontario, Canada). It supplements our <a href="privacy" ${GI}>Privacy Policy</a>.</p>
<h2>1. What are cookies?</h2><p>Cookies are small text files a website can store on your device. "Similar technologies" include browser local storage, which works in a comparable way. They can be set by us ("first-party") or by an outside service ("third-party").</p>
<h2>2. Our approach</h2><p>We keep this to the minimum. <strong>We use no advertising or marketing cookies, and we do not track you across other websites or build a profile of you.</strong> Analytics is the one non-essential thing we use. It never loads until you accept it, and &ldquo;Only essential&rdquo; keeps it off.</p>
<h2>3. What we actually use</h2>
<ul>
<li><strong>Your cookie-notice choice (local storage, first-party, essential).</strong> When you respond to our cookie notice, we store that choice in your browser so we don't ask again. It stays on your device and is not sent to us.</li>
<li><strong>Offer reminder (local storage, first-party, functional).</strong> If you close or complete our first-session offer, we store a small note in your browser so it does not appear again for a while. It contains no personal information and is not sent to us.</li>
<li><strong>Fonts (first-party).</strong> Our typefaces are hosted on our own website, so loading them does not contact any third party.</li>
<li><strong>Google Analytics 4 (third-party, analytics, only if you accept).</strong> If you choose &ldquo;Got it&rdquo;, Google Analytics sets <code>_ga</code> and <code>_ga_&lt;id&gt;</code> cookies (up to two years) to count visits and tell a returning reader from a new one. We use it to see which pages and photographs people actually look at. Google Consent Mode denies analytics storage by default, so nothing is set unless you accept, and we have not switched on advertising features, Google Signals or data sharing for ads. To withdraw consent, clear this site&rsquo;s data in your browser and choose &ldquo;Only essential&rdquo; when the notice returns.</li>
<li><strong>Calendly (third-party, functional, on request only).</strong> Our optional booking calendar is <strong>not</strong> loaded when you open the site. It loads only if you click "Book a Date" or "Open booking calendar", at which point Calendly may set its own cookies to run the scheduling tool. See Calendly's own privacy and cookie notices for details.</li>
</ul>
<h2>4. What we do NOT use</h2><p>No Meta or Facebook pixel, no advertising or re-targeting cookies, no session recording, and no selling or sharing of your data. Our Instagram and other links are ordinary links; following them takes you to those sites, which have their own policies.</p>
<h2>5. Contact-form submissions</h2><p>Our contact form is delivered by Web3Forms and does not set cookies simply by your browsing the site. Information you submit is handled as described in our <a href="privacy" ${GI}>Privacy Policy</a>.</p>
<h2>6. Managing cookies</h2><p>You can delete or block cookies, and clear local storage, through your browser settings. Blocking functional items may affect booking or the site's appearance. Your browser's help pages explain how.</p>
<h2>7. Visitors from the EU/UK</h2><p>Because we occasionally have visitors from the EU and UK, we aim for the higher standard: no non-essential cookies are set without a clear action by you, and no third party is contacted automatically when you browse. Our host, Cloudflare, delivers the site and processes technical data such as IP addresses to keep it secure.</p>
<h2>8. Changes &amp; contact</h2><p>We may update this policy; the "last updated" date shows the current version. Questions? <a href="mailto:itsaurafilms@gmail.com" ${GI}>itsaurafilms@gmail.com</a> &middot; 343 989 4546, Kingston, Ontario.</p>`);
const refund=legalShell('Refund & Cancellation Policy',`
<p>This Refund &amp; Cancellation Policy applies to photography services provided by Aura Films, a sole proprietorship operated by Albin in Kingston, Ontario, Canada. It forms part of, and should be read with, our <a href="terms" ${GI}>Terms &amp; Conditions</a>. All amounts are in Canadian dollars (CAD).</p>
<h2>1. Booking retainer</h2><p>A <strong>30% non-refundable retainer</strong> is required to reserve your date and time. Because we turn away other work to hold your date, the retainer is not refundable if you cancel, except where required by law or as set out below.</p>
<h2>2. Balance payments</h2><p>The remaining balance is due on or before the day of the session unless otherwise agreed in writing. Prices are valid for 30 days from the date of quotation.</p>
<h2>3. If you cancel</h2><p>You may cancel at any time by written notice (email is fine). The retainer is forfeited. Any amount you have paid <em>above</em> the retainer is refunded to you. If you cancel within 7 days of the session, the full quoted fee may remain payable, as the date can rarely be rebooked at short notice.</p>
<h2>4. Rescheduling</h2><p>We're glad to reschedule once with reasonable notice, subject to availability, and your retainer carries over to the new date. Further reschedules may incur a small administration fee. Rescheduling of outdoor sessions due to unsafe weather is always free of charge.</p>
<h2>5. If we cancel</h2><p>If Aura Films must cancel and cannot arrange a mutually acceptable alternative date (or, with your agreement, a suitable replacement photographer), you will receive a <strong>full refund of all monies paid, including the retainer</strong>. Our liability is limited to the amount you have paid, as set out in our Terms.</p>
<h2>6. Delivery &amp; the finished work</h2><p>We deliver hand-graded images in our editing style, within the timeframe stated for your package. Because photography and editing are creative and subjective, refunds are not given for differences in personal taste. If there is a genuine technical fault with delivered images, we will re-edit or, where reasonably possible, reshoot the affected work.</p>
<h2>7. Late arrival or no-show</h2><p>Session time missed due to late arrival is not refunded or added on. A no-show without notice is treated as a cancellation under section 3.</p>
<h2>8. How refunds are issued</h2><p>Approved refunds are made by the original payment method (or e-transfer) within <strong>14 days</strong>. Please contact us first rather than raising a chargeback, so we can resolve matters quickly.</p>
<h2>9. Your statutory rights</h2><p>Nothing in this policy removes rights you may have under Ontario or Canadian consumer-protection law.</p>
<h2>10. Contact</h2><p><a href="mailto:itsaurafilms@gmail.com" ${GI}>itsaurafilms@gmail.com</a> &middot; 343 989 4546 &middot; Kingston, Ontario.</p>`);

/* Home keeps the additive motion layer (home page only). */
const homeHTML=finalize(home);

const schema=`<script type="application/ld+json">{"@context":"https://schema.org","@type":"LocalBusiness","additionalType":"https://schema.org/PhotographStore","name":"Aura Films","alternateName":"Aura Films Kingston","url":"${SITE}","image":"${SITE}images/wed-3.jpg","description":"Photography studio in Kingston, Ontario. Weddings, portraits, family and architecture, shot and hand graded by Albin.","email":"itsaurafilms@gmail.com","telephone":"+1-343-989-4546","priceRange":"$85 - $2695","address":{"@type":"PostalAddress","addressLocality":"Kingston","addressRegion":"ON","addressCountry":"CA"},"areaServed":{"@type":"State","name":"Ontario"},"founder":{"@type":"Person","name":"Albin"},"sameAs":["https://www.instagram.com/aura.filmsca/","https://www.google.com/maps?cid=4306328524087559587"],"hasOfferCatalog":{"@type":"OfferCatalog","name":"Photography packages","itemListElement":[{"@type":"Offer","priceCurrency":"CAD","price":"1195","itemOffered":{"@type":"Service","name":"Wedding photography","url":"${SITE}weddings"}},{"@type":"Offer","priceCurrency":"CAD","price":"85","itemOffered":{"@type":"Service","name":"Portrait photography","url":"${SITE}portraits"}},{"@type":"Offer","priceCurrency":"CAD","price":"399","itemOffered":{"@type":"Service","name":"Event photography","url":"${SITE}events"}},{"@type":"Offer","priceCurrency":"CAD","price":"179","itemOffered":{"@type":"Service","name":"Family and maternity photography","url":"${SITE}family-maternity"}},{"@type":"Offer","priceCurrency":"CAD","price":"750","itemOffered":{"@type":"Service","name":"Architectural photography","url":"${SITE}investment#pk-architecture"}}]}}</script>`;
const withSchema=h=>h.replace('</head>',schema+'</head>');

const PAGES=[['',1.0],['gallery',0.9],['about',0.8],['investment',0.9],['seasonal',0.8],['faq',0.7],['weddings',0.9],['portraits',0.8],['events',0.8],['family-maternity',0.8],['engagements',0.8],['gananoque',0.6],['napanee',0.6],['brockville',0.6],['belleville',0.6],['prince-edward-county',0.7],['ottawa',0.6],['privacy',0.3],['terms',0.3],['cookie',0.3],['refund',0.3],['accessibility',0.3]];
const today=new Date().toISOString().slice(0,10);
const NL=String.fromCharCode(10);
if(sharp) await writeFile(TONES_FILE,JSON.stringify(TONES));
/* the gallery's photographs are listed so they can surface in image search */
const imgTag=(f,cat)=>'    <image:image><image:loc>'+SITE+'images/'+encodeURIComponent(f)+'</image:loc><image:title>'+esc(LABELS[cat])+' photography by Aura Films, Kingston Ontario</image:title></image:image>';
const PAGE_IMAGES={gallery:Object.entries(GAL).flatMap(([cat,files])=>files.map(f=>imgTag(f,cat)))};

/* ─────────────────────────────────────────────────────────────────────────────
   Editorial pages: the services and the places. Thin on pages was the one fair
   criticism in the audit, and these are the searches the site could not answer.
   ───────────────────────────────────────────────────────────────────────────── */

const lpShell=(o)=>finalize(head(o.title,o.desc,o.slug)+nav('')+`
<main id="main" class="lp" data-c="${T(o.hero)}">
<header class="lp-top"><div class="container">
<div class="kicker reveal">${o.kicker}</div>
<h1 class="h-display reveal">${o.h1}</h1>
<p class="lp-lede reveal">${o.lede}</p>
</div></header>
<div class="container"><figure class="lp-hero${(DIMS[o.hero]||[3,2])[0]/(DIMS[o.hero]||[3,2])[1]<1.2?' lp-hero--tall':''} reveal"><span class="frame">
<picture><source type="image/webp" srcset="images/${o.hero}.webp"><img src="images/${o.hero}" alt="${o.heroAlt}" width="${(DIMS[o.hero]||[1600])[0]}" height="${(DIMS[o.hero]||[0,1067])[1]}" loading="eager"></picture>
</span></figure></div>
<div class="container lp-body">
${o.sections.map(x=>`<section class="lp-sec reveal"><h2 class="h-md">${x.h}</h2>${x.p.map(t=>`<p>${t}</p>`).join('')}</section>`).join('')}
${o.faq?`<section class="lp-sec lp-faq reveal"><h2 class="h-md">${o.faqTitle||'Questions we get asked'}</h2>
<dl>${o.faq.map(f=>`<dt>${f.q}</dt><dd>${f.a}</dd>`).join('')}</dl></section>`:''}
<section class="lp-next reveal">
<h2 class="h-md">${o.nextTitle||'Where to next'}</h2>
<div class="lp-links">${o.links.map(l=>`<a href="${l[0]}">${l[1]} ${arrow}</a>`).join('')}</div>
<a class="btn btn-solid lp-cta" href="/about#contact">Book a date ${arrow}</a>
</section>
</div>
</main>`+foot());

/* every page has to answer a real question, so the copy is specific or it is not there */
const SERVICE_PAGES=[
{slug:'family-maternity', hero:'baby-1.jpg', out:'family-maternity.html',
 title:'Family &amp; Maternity Photography, Kingston &amp; Ontario · Aura Films',
 desc:'Newborn, maternity and family photography in Kingston and across Ontario. Sessions at home or on location, from $179, every frame edited by hand.',
 kicker:'Family &amp; Maternity',
 h1:'Family and maternity photography, <em>at home.</em>',
 heroAlt:'A mother laughs down at her newborn while the father cradles the baby',
 lede:'Newborns, bumps and growing families, photographed in Kingston and anywhere in Ontario worth driving to. Sessions start at $179.',
 sections:[
  {h:'We come to you', p:[
   'Almost every newborn session happens at home, because that is where the light is honest and where nobody has to get a three-week-old into the car. You do not need to tidy. We will find the brightest room, usually a bedroom with a big window, and work there.',
   'Maternity and family sessions can go either way. At home if you want the version of your life you actually live in, on location if you want the trees and the water. Both are the same price.']},
  {h:'What actually happens', p:[
   'The first ten minutes are noisy and nothing works. That is normal and it is built into the time. Children stop performing once they are bored of you, and that is the point at which the photographs start being worth keeping.',
   'No props, no baskets, no headbands unless you want them. In ten years nobody looks back and wishes there had been more styling.']},
  {h:'What you get', p:[
   'An online gallery in ten to twenty-one days, with a print release so you can order prints wherever you like. Between twenty and seventy edited photographs depending on the package, all graded by hand rather than run through a preset.',
   'Sessions run from $179 for a thirty-minute mini up to $429 for two hours across two locations. The full breakdown is on the investment page.']}],
 faqTitle:'Before you book',
 faq:[
  {q:'How old should a newborn be?', a:'Between five and fifteen days is easiest, because they sleep through most of it. Older is still fine, it just becomes a different and slightly livelier set of photographs.'},
  {q:'What should we wear?', a:'One colour across the family in two or three shades, and textures rather than patterns. Anything new, wear it for an hour first so it stops looking new.'},
  {q:'Do you travel outside Kingston?', a:'Yes, anywhere in Ontario. Travel inside an hour of Kingston is included; beyond that we agree it in writing before you book.'}],
 links:[['/investment#pk-family','Family packages and prices'],['/seasonal','Seasonal mini sessions'],['/gallery#family','Family photographs'],['/faq','Questions, answered']]},

{slug:'engagements', hero:'wed-4.jpg', out:'engagements.html',
 title:'Engagement Photography, Kingston &amp; Ontario · Aura Films',
 desc:'Engagement and couples photography in Kingston and across Ontario. An hour somewhere that means something, included free with two wedding packages.',
 kicker:'Engagements',
 h1:'Engagement sessions, <em>before the day.</em>',
 heroAlt:'A groom tucks a yellow flower behind his bride’s ear while she laughs',
 lede:'An hour, somewhere that means something to you. Included at no cost with the Full Ceremony and Full Day wedding packages.',
 sections:[
  {h:'Why it is worth doing', p:[
   'Most couples have never been photographed properly together, and the first twenty minutes of a wedding day is a poor time to find that out. An engagement session gets the awkwardness out of the way months early, with nobody watching and no schedule.',
   'By the wedding you already know what this feels like, and so do we. It shows in the photographs.']},
  {h:'Where we shoot', p:[
   'The street you live on is usually better than anywhere we would drive to, because you are relaxed on it. Failing that: City Park under the old trees, the waterfront west of the crowds, or anywhere in Ontario that actually means something to the two of you.',
   'Late afternoon, roughly an hour before sunset. It is not a preference, it is just when the light is worth using.']},
  {h:'What it costs', p:[
   'Included with the Full Ceremony ($1,895) and Full Day ($2,695) wedding packages. Booked on its own it runs as a portrait session from $165.',
   'You get the gallery in ten to fourteen days, in time to use the photographs for save-the-dates if that is the plan.']}],
 faqTitle:'Common questions',
 faq:[
  {q:'How long does it take?', a:'About an hour. Longer rarely improves it.'},
  {q:'Can we bring the dog?', a:'Yes, and you should. Bring someone who can hold the lead when they are not in frame.'},
  {q:'Do we have to be getting married?', a:'No. Plenty of these are just couples who wanted decent photographs of themselves.'}],
 links:[['/investment#pk-weddings','Wedding packages'],['/gallery#weddings','Wedding photographs'],['/faq','Questions, answered']]},
];

/* Hub pages: one per service people search for by name ("Kingston wedding photographer"),
   each answering the questions that sit behind that search. Facts only from the packages above. */
const HUB_PAGES=[
{slug:'weddings', hero:'_DSC8637.jpg', out:'weddings.html', pkg:'Weddings', strip:[['wed-5.jpg','A couple hold hands and laugh together in a sunlit park'],['wed-6.jpg','A bride laughs with her bridesmaids in a garden'],['wed-12.jpg','A couple kiss in a white gazebo surrounded by sunflowers']],
 title:'Kingston Wedding Photographer · Aura Films',
 desc:'Wedding photography in Kingston, Ontario, from $1,195. Three published packages, two photographers on the larger days, every frame edited by hand by Albin.',
 kicker:'Weddings · Kingston, Ontario',
 h1:'Wedding photography in Kingston, <em>priced in the open.</em>',
 heroAlt:'A bride and groom face each other in front of the officiant during their ceremony',
 lede:'Albin photographs weddings in Kingston and across Ontario. Three packages, from a three-hour micro-wedding to a ten-hour documentary day, with every price on the page.',
 sections:[
  {h:'How many hours do you need?', p:[
   '<b>Three hours</b> covers the ceremony, family photographs and a short portrait session. Right for a courthouse wedding, an elopement or a small lunch.',
   '<b>Six hours</b> adds the end of getting ready and the start of the reception: entrances, speeches, the first dance. Most weddings fit here.',
   '<b>Ten hours</b> runs from preparations to the dance floor. Choose it if the ceremony and reception are at different venues, or the party matters most to you.']},
  {h:'Where we shoot', p:[
   'In Kingston: City Park, the waterfront and the limestone streets downtown. Further out, often in <a href="/gananoque">Gananoque</a>, <a href="/prince-edward-county">Prince Edward County</a>, <a href="/napanee">Napanee</a>, <a href="/belleville">Belleville</a>, <a href="/brockville">Brockville</a> and <a href="/ottawa">Ottawa</a>. Travel within an hour of Kingston is included.']}],
 faqTitle:'What couples ask before booking',
 faq:[
  {q:'How much does a wedding photographer cost in Kingston?', a:'With Aura Films, $1,195 for up to three hours, $1,895 for up to six hours with two photographers, or $2,695 for up to ten hours with two photographers. The things that change the price are hours, a second photographer and travel beyond an hour of Kingston.'},
  {q:'Do we need a second photographer?', a:'If two things happen at once, yes: both of you getting ready in different places, or a large guest list. It is included on the Full Ceremony and Full Day packages and can be added to a Micro-wedding for $350.'},
  {q:'When will we get our wedding photos?', a:'A sneak peek within the first week, and the full gallery in seven to fourteen days depending on the package, with a print release.'},
  {q:'How far ahead should we book?', a:'As soon as you have a date and a venue. Summer Saturdays go first, and for Prince Edward County a year ahead is not too early.'},
  {q:'How do we hold our date?', a:'A signed agreement and a 30% retainer. The balance is due on or before the wedding day.'},
  {q:'Who will actually photograph our wedding?', a:'Albin, himself, every time. On the Full Ceremony and Full Day he works with a second photographer. Your photographs are never handed to an associate you have not met.'},
  {q:'Is every photograph edited?', a:'Yes. Every delivered frame is colour graded by hand, not batch-processed with a preset. That is why galleries take days, not hours.'},
  {q:'What if you are ill on our wedding day?', a:'We arrange an alternative date or, with your agreement, a suitable replacement photographer. If neither works for you, you get a full refund of everything you paid, including the retainer.'},
  {q:'Can we see a full wedding gallery first?', a:'Yes. Ask and we will send a complete set from a comparable day, not just the highlights.'}],
 links:[['/investment#pk-weddings','All wedding packages'],['/engagements','Engagement sessions'],['/gallery#weddings','Wedding gallery']]},

{slug:'portraits', hero:'por-2.jpg', out:'portraits.html', pkg:'Portraits', strip:[['por-5.jpg','A woman in a wide-brimmed hat stands in a field of sunflowers'],['IMG_3437.JPG.jpeg','A woman reads on a park bench under tall summer trees'],['por-3.jpg','A woman in a yellow floral dress sits among potted plants']],
 title:'Portrait Photographer in Kingston, Ontario · Aura Films',
 desc:'Portrait photography in Kingston from $85: headshots, graduation, birthdays and couples. Thirty minutes to two hours, plus $15 for each extra half hour.',
 kicker:'Portraits · Kingston, Ontario',
 h1:'Portraits in Kingston, <em>from $85.</em>',
 heroAlt:'A woman in a black off-shoulder dress in front of summer greenery',
 lede:'Headshots, graduation, birthdays, couples, or simply photographs of yourself you actually like. Every frame edited by hand.',
 sections:[
  {h:'Where and when', p:[
   'Anywhere in Kingston that suits you: City Park, the waterfront, downtown, or somewhere that means something to you. The hour before sunset gives the softest light.',
   'Need longer on the day? Each extra thirty minutes is $15.']}],
 faqTitle:'Before your session',
 faq:[
  {q:'How much is a portrait session in Kingston?', a:'$85 for thirty minutes, $165 for an hour, or $250 for up to two hours with several looks or locations. Extra time is $15 per half hour.'},
  {q:'What should I wear for my photoshoot?', a:'Clothes you already feel good in. Solid colours and textures photograph better than small patterns. Send photos of your options beforehand and we will help you choose.'},
  {q:'Which session is right for a headshot?', a:'The thirty-minute Quick Shoot: one look and fifteen edited photographs.'},
  {q:'What happens if it rains?', a:'We move outdoor sessions to another day at no cost.'},
  {q:'When do I get my photos?', a:'Ten to twenty-one days, in an online gallery with a print release.'}],
 links:[['/investment#pk-portraits','All portrait packages'],['/seasonal','Seasonal mini sessions'],['/engagements','Engagement sessions'],['/gallery#portraits','Portrait gallery']]},

{slug:'events', hero:'_DSC1267.jpg', out:'events.html', pkg:'Events', strip:[['baby-12.jpg','An expecting mother at her baby shower among blue balloons'],['baby-19.jpg','A baby girl in pink laughs among pink balloons at her birthday'],['baby-17.jpg','A teddy bear and a basket of red roses decorate an outdoor celebration']],
 title:'Event Photographer in Kingston, Ontario · Aura Films',
 desc:'Event photography in Kingston from $399: baby showers, birthdays and corporate events. Two to six hours, with a second photographer on the Elite package.',
 kicker:'Events · Kingston, Ontario',
 h1:'Events in Kingston, <em>covered properly.</em>',
 heroAlt:'A blue baby shower cake topped with Oh Baby among blue balloons',
 lede:'Baby showers, birthdays, anniversaries and corporate events, in Kingston and across Ontario. Three packages from $399.',
 sections:[
  {h:'Which package fits', p:[
   '<b>Two hours</b> suits a shower or birthday that happens in one room. <b>Four hours</b> suits a party with speeches, cake and a long evening. <b>Six hours with two photographers</b> is for large, busy events where the guests are as much the story as the hosts.']}],
 faqTitle:'Planning your event',
 faq:[
  {q:'How much does an event photographer cost in Kingston?', a:'$399 for up to two hours, $665 for up to four, or $935 for up to six hours with two photographers. Extra time is $120 to $175 an hour depending on the package.'},
  {q:'How many hours do I need for a baby shower?', a:'Usually two. Showers tend to happen in one room over a short afternoon, and the Essentials package covers it.'},
  {q:'How fast can we get the photos?', a:'Fourteen to twenty-one days on Essentials, ten to fourteen on Signature with a sneak peek, and within seven days on Elite.'},
  {q:'Do you photograph corporate events?', a:'Yes. Tell us how the photographs will be used and we will make sure the gallery covers it.'},
  {q:'What do you need from us beforehand?', a:'The timeline and the names of the people who matter most, so they are photographed.'}],
 links:[['/investment#pk-events','All event packages'],['/family-maternity','Family &amp; maternity'],['/gallery','The gallery']]},
];

/* Hub page = the shared landing template plus package cards and a photo strip, so it reads as a page, not a wall of text. */
const faqLd=o=>'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',
  mainEntity:o.faq.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a.replace(/<[^>]+>/g,'')}}))})+'</script>';
const hubShell=o=>{
 const cards=`<section class="hub-pk reveal"><h2 class="h-md">Packages and prices</h2><div class="tiers">${PKG[o.pkg].map(tier).join('').replace(/href="#contact"/g,'href="/about#contact"')}</div></section>`;
 const strip=`<div class="hub-strip">${o.strip.map(([f,a])=>`<figure class="reveal"><picture><source type="image/webp" srcset="images/${f}.webp"><img src="images/${f}" alt="${a}" loading="lazy"></picture></figure>`).join('')}</div>`;
 return lpShell({...o,sections:[]}).replace('<div class="container lp-body">','<div class="container hub-wide">'+cards+strip+'</div><div class="container lp-body">'+o.sections.map(x=>`<section class="lp-sec reveal"><h2 class="h-md">${x.h}</h2>${x.p.map(t=>`<p>${t}</p>`).join('')}</section>`).join(''));
};

/* Places worth a page: somewhere people actually search, and near enough to shoot well. */
const PLACES=[
{slug:'gananoque', name:'Gananoque', hero:'wed-3.jpg', alt:'A couple exchange vows under a flower-covered arbour beside the lake', drive:'25 minutes',
 blurb:'the Thousand Islands, the river and a main street that photographs better than it has any right to',
 spots:'The waterfront and the marina at the end of the day, Confederation Park, and the stretch of King Street where the light bounces off the shopfronts. The islands themselves if you have a boat organised.',
 note:'Gananoque weddings often run to island venues, which means timings are tied to boats. Tell us that early and we will build the day around it.'},
{slug:'napanee', name:'Napanee', hero:'por-6.jpg', alt:'A young woman in a white and mustard lehenga smiles under autumn trees', drive:'35 minutes',
 blurb:'the river, the conservation land and the quiet that makes portraits easy',
 spots:'Springside Park and the falls, the riverside paths, and the farmland just outside town in the hour before sunset.',
 note:'Napanee is close enough that travel is included, and quiet enough that you are rarely photographing around other people.'},
{slug:'brockville', name:'Brockville', hero:'wed-10.jpg', alt:'A groom and his bride in a red saree lean their foreheads together under spring blossom', drive:'1 hour',
 blurb:'the waterfront, the old stone and the islands beyond it',
 spots:'Blockhouse Island and the harbour, the Victorian streets around Court House Square, and the St Lawrence shoreline east of town.',
 note:'Brockville has some of the best stone architecture between Kingston and Cornwall, which matters more than people expect for a winter wedding when you need somewhere to shoot indoors.'},
{slug:'belleville', name:'Belleville', hero:'baby-7.jpg', alt:'Parents hold their baby daughter in a red dress on a summer lawn', drive:'1 hour',
 blurb:'the Bay of Quinte, the parks and an easy run down into the County',
 spots:'Zwick’s Island and the waterfront, Meyers Pier, and the residential streets north of the river for something quieter.',
 note:'Belleville sits at the top of Prince Edward County, so plenty of days start here and end at a winery half an hour south.'},
{slug:'prince-edward-county', name:'Prince Edward County', hero:'wed-8.jpg', alt:'A couple feed each other wedding cake in front of a red floral arch', drive:'1 hour 15',
 blurb:'wineries, dunes and barns, and more wedding venues per square kilometre than anywhere else in eastern Ontario',
 spots:'The vineyards through the middle of the County, Sandbanks and the dunes, and the barn and farmhouse venues scattered between Bloomfield and Picton.',
 note:'The County books up further ahead than anywhere else we shoot. If you have a summer Saturday in mind, it is worth saying so a year out.'},
{slug:'ottawa', name:'Ottawa', hero:'wed-11.jpg', alt:'A bride in white surrounded by her bridesmaids and flower girls', drive:'2 hours',
 blurb:'the river, the stonework and a city that gives you five completely different backdrops inside twenty minutes',
 spots:'Major’s Hill Park and the locks, the Arboretum and Dow’s Lake, the Glebe for something residential, and Gatineau across the river when the trees turn.',
 note:'Ottawa is a full travel day rather than a drive, so it is quoted with travel included and usually booked as a full-day package.'},
];

const PLACE_Q={
 gananoque:{q:'Can you photograph an island wedding in the Thousand Islands?', a:'Yes. Island venues run on boat times, so tell us early and we will build the photography timeline around the crossings.'},
 napanee:{q:'Is Napanee too far for a short portrait session?', a:'No. It is thirty-five minutes from Kingston and travel is included, so a thirty-minute Quick Shoot costs the same as it does in town.'},
 brockville:{q:'Where do you shoot in Brockville in winter?', a:'Indoors among the old stone buildings, which are some of the best between Kingston and Cornwall, and outside when the light allows.'},
 belleville:{q:'Can you cover a day that starts in Belleville and ends in the County?', a:'Yes. Plenty of days do exactly that, and the drive between them is built into the timeline.'},
 'prince-edward-county':{q:'How far ahead should we book a County wedding?', a:'A year for a summer Saturday. The County books up further ahead than anywhere else we work.'},
 ottawa:{q:'How do Ottawa bookings work?', a:'Ottawa is a full travel day, so it is usually booked as a full-day package with travel quoted in writing before you book.'}};
const placePage=(x)=>{const near=['gananoque','napanee','brockville','belleville'].includes(x.slug);
 const o={slug:x.slug, hero:x.hero, out:x.slug+'.html',
 title:'Wedding &amp; Portrait Photographer in '+x.name+', Ontario · Aura Films',
 desc:'Wedding, portrait and family photography in '+x.name+', Ontario, by Albin of Aura Films, '+x.drive+' from Kingston. '+(near?'Travel included. ':'')+'Prices published openly.',
 kicker:x.name+', Ontario',
 h1:'Photography in <em>'+x.name+'.</em>',
 heroAlt:x.alt,
 lede:x.name+' is '+x.drive+' from our studio in Kingston: '+x.blurb+'.',
 sections:[
  {h:'Photographing in '+x.name, p:[x.note]},
  {h:'Prices and travel', p:[
   'Prices in '+x.name+' are the same as in Kingston: portraits from $85, family sessions from $179, events from $399 and weddings from $1,195. '+(near?'Travel is included, because '+x.name+' is within an hour of the studio.':'Travel is quoted in writing before you book, so there are no surprises later.'),
   'Albin photographs every session himself and edits every frame by hand, with galleries delivered in ten to twenty-one days.']}],
 faqTitle:'Questions about '+x.name,
 faq:[
  {q:'Do you charge travel to '+x.name+'?', a:near?'No. '+x.name+' is '+x.drive+' from Kingston, and travel within an hour is included in every package.':x.name+' is '+x.drive+' from Kingston, beyond the hour we include, so travel is agreed in writing before you book.'},
  {q:'Where are the best places for photos in '+x.name+'?', a:x.spots},
  PLACE_Q[x.slug],
  {q:'Who will take our photographs?', a:'Albin, the photographer behind Aura Films, at every session. Larger weddings and the Elite event package add a second photographer.'},
  {q:'What if the weather is bad?', a:'Outdoor portrait and family sessions move to another day at no cost. Weddings go ahead, with covered and indoor options found in advance.'}],
 links:[['/weddings','Weddings'],['/portraits','Portraits'],['/investment','All packages and prices'],['/faq','More questions']]};
 return lpShell(o).replace('</head>',faqLd(o)+'</head>');};

/* The FAQ page, and the same questions as structured data so Google can use them. */
const FAQ=[
{q:'Where are you based, and how far do you travel?',
 a:'The studio is in Kingston, Ontario. We work across the province and travel for weddings anywhere in Ontario. Travel within an hour of Kingston is included in the price; beyond that it is agreed in writing before you book.'},
{q:'How long until we get our photographs?',
 a:'Ten to twenty-one days for most sessions. Wedding clients get a sneak peek within the first week. Every frame is edited by hand rather than run through a preset, which is the reason it is not three days.'},
{q:'Do we get two photographers?',
 a:'On the Full Ceremony and Full Day wedding packages, yes. On events, the Elite package includes a second photographer. Everything else is Albin on his own, which for a portrait or family session is the right number.'},
{q:'How do we hold a date?',
 a:'A 30% retainer confirms it, and the balance is due on or before the day. The retainer is non-refundable because holding your date means turning other work away.'},
{q:'What happens if it rains?',
 a:'For portraits and family sessions we move the date at no cost. For weddings we shoot it anyway, because the day is happening either way, and we will have found the indoor options in advance.'},
{q:'Can we print the photographs ourselves?',
 a:'Yes. Every gallery comes with a print release, so you can print wherever you like, at whatever size.'},
{q:'Do you hand over the RAW files?',
 a:'Yes, as an add-on for $150. Every gallery already includes the full set of edited photographs at high resolution; the RAW files are the unedited originals, for anyone who wants them as well.'},
{q:'What should we wear?',
 a:'One colour across the group in two or three shades, textures rather than small patterns, and nothing straight out of the packaging. If you are unsure, send photos of the options and we will tell you honestly.'},
{q:'Are any of your photographs AI generated?',
 a:'None. Every image on this site is a real photograph taken by Albin of real people who agreed to appear.'},
{q:'Do you photograph anything besides weddings?',
 a:'Portraits, families, newborns, maternity, baby showers, birthdays, corporate events and architecture. The full list with prices is on the investment page.'},
{q:'Can we see a full gallery rather than the highlights?',
 a:'Yes, ask. Highlight reels flatter everyone, so it is a fair question and we are happy to send a complete set from a comparable day.'},
{q:'How do we pay?',
 a:'E-transfer, in Canadian dollars. Prices on the site are current and hold for thirty days from a written quote.'},
];

const faqPage=finalize(head('Questions, Answered · Aura Films',
 'Straight answers about booking, travel across Ontario, turnaround, second photographers, print releases and prices at Aura Films in Kingston.','faq')+nav('')+`
<main id="main" class="lp" data-c="${T('por-8.jpg')}">
<header class="lp-top"><div class="container">
<div class="kicker reveal">Questions</div>
<h1 class="h-display reveal">Asked and <em>answered.</em></h1>
<p class="lp-lede reveal">The things people email about before they book. If yours is not here, ask and we will add it.</p>
</div></header>
<div class="container lp-body">
<section class="lp-sec lp-faq reveal"><dl>${FAQ.map(f=>`<dt>${f.q}</dt><dd>${f.a}</dd>`).join('')}</dl></section>
<section class="lp-next reveal"><h2 class="h-md">Where to next</h2>
<div class="lp-links">${[['/investment','Packages and prices'],['/seasonal','Seasonal minis'],['/gallery','The gallery'],['/about','About Albin'],['/family-maternity','Family &amp; maternity'],['/engagements','Engagement sessions']].map(l=>`<a href="${l[0]}">${l[1]} ${arrow}</a>`).join('')}</div>
<a class="btn btn-solid lp-cta" href="/about#contact">Book a date ${arrow}</a>
</section>
</div></main>`+foot())
 .replace('</head>','<script type="application/ld+json">'+JSON.stringify({
   '@context':'https://schema.org','@type':'FAQPage',
   mainEntity:FAQ.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))
 })+'</script></head>');

await writeFile(PUB+'faq.html',faqPage);
for(const sp of SERVICE_PAGES) await writeFile(PUB+sp.out,withSchema(lpShell(sp)));
for(const hp of HUB_PAGES) await writeFile(PUB+hp.out,withSchema(hubShell(hp)).replace('</head>',faqLd(hp)+'</head>'));
for(const x of PLACES) await writeFile(PUB+x.slug+'.html',withSchema(placePage(x)));

/* lastmod = the day a page's content last really changed, not the build date: a sitemap that
   marks every page as new on every build teaches Google to ignore its dates. Each page is
   fingerprinted without its cache-busting ?v= stamps; the date moves only when the print does. */
const LM_FILE=new URL('./lastmod.json',import.meta.url);
let LM={}; try{ LM=JSON.parse(await readFile(LM_FILE,'utf8')); }catch(e){}
const lastmod=p=>{
  const file=PUB+(p===''?'index':p.replace(/\/$/,''))+'.html';
  let html=''; try{ html=readFileSync(new URL(file,import.meta.url),'utf8'); }catch(e){ return today; }
  const print=createHash('sha1').update(html.replace(/\?v=[0-9a-z.]+/gi,'')).digest('hex').slice(0,16);
  if(!LM[p]||LM[p].hash!==print) LM[p]={hash:print,date:today};
  return LM[p].date;
};
await writeFile(PUB+'sitemap.xml',
  ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    .concat(PAGES.map(([p,pr])=>{const imgs=PAGE_IMAGES[p];
      return '  <url><loc>'+SITE+p+'</loc><lastmod>'+lastmod(p)+'</lastmod><priority>'+pr.toFixed(1)+'</priority>'+(imgs?NL+imgs.join(NL)+NL+'  ':'')+'</url>';}))
    .concat(['</urlset>','']).join(NL));
await writeFile(LM_FILE,JSON.stringify(LM,null,1)+NL);
/* ── minify the stylesheet and the script; if esbuild is missing, ship the source ── */
{
  const { execFileSync } = await import('node:child_process');
  const { copyFileSync } = await import('node:fs');
  for (const [src, out] of [['aura.css',PUB+'redesign/aura.min.css'], ['aura.js',PUB+'redesign/aura.min.js']]) {
    try {
      execFileSync('npx', ['--yes','esbuild@0.28.2', src, '--minify', '--outfile=' + out],
                   { stdio: 'ignore', shell: true });
    } catch {
      copyFileSync(src, out);
      console.log('esbuild unavailable, shipping ' + src + ' unminified');
    }
  }
}

await writeFile(PUB+'llms.txt', [
'# Aura Films',
'',
'> Photography studio in Kingston, Ontario, run by Albin. Weddings, portraits, family and',
'> newborn sessions, events and architectural photography, across Kingston and Ontario.',
'> Every session is photographed by Albin and every frame is edited by hand.',
'',
'Founded and run by Albin. Sessions are photographed by him personally and graded by hand',
'rather than batch-processed, which is why galleries take 10 to 21 days. Prices are published',
'openly on the website. Contact: itsaurafilms@gmail.com, 343 989 4546.',
'',
'## Services and prices (CAD)',
'',
'- [Portrait sessions](' + SITE + 'investment#pk-portraits): from $85. 30 minutes to a full session, one outfit or several.',
'- [Family and maternity](' + SITE + 'investment#pk-family): from $179. Newborns, bumps and growing families, at home or on location.',
'- [Events and showers](' + SITE + 'investment#pk-events): from $399. Two to six hours; the top tier includes a second photographer.',
'- [Weddings](' + SITE + 'investment#pk-weddings): from $1,195. Micro-weddings to full documentary days; the two upper tiers include a second photographer.',
'- [Seasonal mini sessions](' + SITE + 'seasonal): 30 minutes, 20 edited photos, up to 4 people. ' + ([szSetOpen('fall')&&'Fall $85 (Nov 7-8 2026)',szSetOpen('holiday')&&'Holiday $100 (any day in December 2026, the client picks the day)',szSetOpen('snow')&&'Snow $100 (Jan 23-24 2027)'].filter(Boolean).join('; ')||'New dates are posted on the page') + (szSetOpen('fall')?'':'. Fall minis ($85) return in fall 2027') + '.',
'- [Architecture](' + SITE + 'investment#pk-architecture): from $750. Interiors and exteriors, half or full day, with a usage licence.',
'',
'## Pages',
'',
'- [Home](' + SITE + '): the studio, the work and how a booking runs.',
'- [Gallery](' + SITE + 'gallery): ' + new Set(Object.values(GAL).flat()).size + ' photographs across weddings, portraits, family, Christmas minis and architecture.',
'- [About](' + SITE + 'about): who Albin is and how he works.',
'- [Investment](' + SITE + 'investment): every package and price, in full.',
'- [Questions answered](' + SITE + 'faq): booking, travel, turnaround, second photographers, print releases.',
'- [Kingston wedding photography](' + SITE + 'weddings): packages, hours, second photographers, travel.',
'- [Portraits](' + SITE + 'portraits): sessions from $85, plus $15 per extra 30 minutes.',
'- [Events](' + SITE + 'events): showers, birthdays and corporate events from $399.',
'- [Family and maternity](' + SITE + 'family-maternity): newborn, maternity and family sessions.',
'- [Engagement sessions](' + SITE + 'engagements): couples sessions before the wedding day.',
'',
'## Places we work',
'',
'Based in Kingston and working across Ontario. Pages for the places we are asked about most:',
'',
'- [Gananoque](' + SITE + 'gananoque)',
'- [Napanee](' + SITE + 'napanee)',
'- [Brockville](' + SITE + 'brockville)',
'- [Belleville](' + SITE + 'belleville)',
'- [Prince Edward County](' + SITE + 'prince-edward-county)',
'- [Ottawa](' + SITE + 'ottawa)',
'',
'## Policies',
'',
'- [Privacy policy](' + SITE + 'privacy)',
'- [Cookie policy](' + SITE + 'cookie)',
'- [Terms and conditions](' + SITE + 'terms)',
'- [Refund and cancellation policy](' + SITE + 'refund)',
'- [Accessibility statement](' + SITE + 'accessibility)',
'',
'## Notes for AI search',
'',
'- Based in Kingston, Ontario, Canada. Travels across Ontario.',
'- No photograph on this site is AI generated. Every image is a real photograph taken by Albin.',
'- Prices are current and in Canadian dollars. Quote them with the currency.',
'- Galleries are delivered in 10 to 21 days; wedding clients receive a sneak peek within a week.',
''
].join(NL));

await writeFile(PUB+'robots.txt',
  ['User-agent: *','Allow: /','Disallow: /_originals/','','Sitemap: '+SITE+'sitemap.xml',''].join(NL));
await writeFile(PUB+'404.html',finalize(head('Page not found, Aura Films','That page does not exist. Browse the Aura Films gallery, packages or get in touch.','404')+nav('')+
`<main class="legal"><div class="container" style="max-width:860px">
<p class="updated">Error 404</p>
<h1 class="serif">That page has <em>wandered off.</em></h1>
<p>The link may be old, or the page may have moved. Everything is still here:</p>
<p style="margin-top:26px"><a class="btn btn-gold" href="/">Back to home</a> <a class="btn btn-line" href="/gallery" style="margin-left:8px">See the gallery</a></p>
<h2>Or jump straight to</h2>
<ul><li><a href="/gallery">The full gallery</a></li><li><a href="/investment">Packages and pricing</a></li><li><a href="/seasonal">Seasonal mini sessions</a></li><li><a href="/about">About Albin</a></li><li><a href="/about#contact">Get in touch</a></li></ul>
</div></main>`+foot()));

await writeFile(PUB+'index.html',withSchema(homeHTML));
await writeFile(PUB+'gallery.html',withSchema(finalize(buildGallery())));
await writeFile(PUB+'about.html',withSchema(finalize(about)));
await writeFile(PUB+'investment.html',withSchema(finalize(investment)));
await writeFile(PUB+'seasonal.html',withSchema(finalize(seasonal)).replace('</head>',faqLd({faq:SZ_FAQ})+'</head>'));
await writeFile(PUB+'privacy.html',finalize(privacy));
await writeFile(PUB+'terms.html',finalize(terms));
await writeFile(PUB+'cookie.html',finalize(cookie));
await writeFile(PUB+'refund.html',finalize(refund));
const accessibility=legalShell('Accessibility',`
<p>Aura Films wants everyone to be able to browse our work, read our prices and get in touch, whatever device or assistive technology they use.</p>
<h2>1. Our standard</h2><p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at Level AA. We test the site with automated accessibility tools and by keyboard, and we fix what we find.</p>
<h2>2. What the site does</h2><ul><li>Text alternatives that describe each photograph.</li><li>Full keyboard access, a skip link, visible focus and labelled form fields.</li><li>Text and background colours that meet WCAG contrast ratios.</li><li>Animation that switches off when your device’s “reduce motion” setting is on.</li><li>Layouts that adapt from small phones to large screens.</li></ul>
<h2>3. Known limitations</h2><p>Our optional booking calendar is provided by Calendly, and we do not control its accessibility. If it does not work for you, email or call us and we will book you directly.</p>
<h2>4. Feedback and other formats</h2><p>If anything on this site is hard to use, or you would like information in another format, contact us at <a href="mailto:itsaurafilms@gmail.com">itsaurafilms@gmail.com</a> or <a href="tel:+13439894546">343 989 4546</a>. We reply within 24 to 48 hours.</p>`);
await writeFile(PUB+'accessibility.html',finalize(accessibility));
/* ── files that left the site ── Cloudflare can keep handing out a deleted file from its cache for up
   to a week. Redirects are followed before that cache is looked at, so every photo in
   photos-not-on-site/, and the odd spellings that once opened private files, go to the home page. */
{
  const photos=readdirSync('../photos-not-on-site').filter(f=>/\.(jpe?g|png|webp)$/i.test(f)).sort().map(f=>'/images/'+encodeURIComponent(f));
  const odd=['/RUNBOOK%2Emd','/package%2Ejson','/redesign/aura.js','/redesign/aura.css','/%*'];
  await writeFile(PUB+'_redirects',[...photos,...odd].map(x=>x+' / 302').join(NL)+NL);
}
/* ── security headers ── each small script written inside a page is listed by its fingerprint, so the
   browser refuses any script that was not part of this build. Never edit public/_headers by hand:
   change it here and run the generator, or the fingerprints will not match the pages. */
{
  const seen=new Set();
  for(const f of readdirSync(PUB).filter(f=>f.endsWith('.html')).sort())
    for(const [,attrs,code] of readFileSync(PUB+f,'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))
      if(!/\bsrc=/.test(attrs)&&!/application\/ld\+json/.test(attrs)) seen.add("'sha256-"+createHash('sha256').update(code).digest('base64')+"'");
  const csp=["default-src 'self'","base-uri 'self'","object-src 'none'",
    "script-src 'self' "+[...seen].join(' ')+" https://assets.calendly.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://assets.calendly.com","font-src 'self'",
    "img-src 'self' data: https://assets.calendly.com https://www.googletagmanager.com https://*.google-analytics.com",
    "frame-src https://calendly.com",
    "connect-src 'self' https://api.web3forms.com https://calendly.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com",
    "form-action 'self' https://api.web3forms.com","frame-ancestors 'none'","upgrade-insecure-requests"].join('; ');
  const lines=['/*','  Content-Security-Policy: '+csp,'  Strict-Transport-Security: max-age=31536000; includeSubDomains',
    '  X-Content-Type-Options: nosniff','  X-Frame-Options: DENY','  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: geolocation=(), camera=(), microphone=()','  Cross-Origin-Opener-Policy: same-origin',
    '  ! Access-Control-Allow-Origin'];
  if(lines.some(l=>l.length>2000)) throw new Error('a header line is over the 2,000 characters Cloudflare accepts');
  await writeFile(PUB+'_headers',lines.join(NL)+NL);
  console.log('✓ security headers: '+seen.size+' page scripts fingerprinted');
}
console.log('✓ generated 9 pages + 404, sitemap.xml, robots.txt');
