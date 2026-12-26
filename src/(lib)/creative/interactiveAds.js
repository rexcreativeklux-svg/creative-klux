"use client";

/**
 * Interactive and Playable ads — templates, the HTML each network accepts, and
 * the files we hand back (one .html, or a .zip).
 *
 * Everything is built in the browser from the brand's details and the pictures
 * the user picked or generated; there is no server step and no extra cost.
 *
 *   TEMPLATES            what the user can make (Interactive and Playable)
 *   TARGETS              where the file is going, and that network's rules
 *   buildAdPackage(...)  → { blob, fileName, bytes, limit, html }
 *   buildPreviewHtml(..) → html with the pictures inlined, for an <iframe srcDoc>
 *
 * Network rules followed here (Dec 2026):
 *   Google Display HTML5   ZIP, one HTML + assets, ≤ 600 KB, `clickTag`, ad.size meta.
 *                          Only for accounts 90+ days old with $9,000+ lifetime spend.
 *   Google Display AMPHTML ZIP, ≤ 600 KB, <html ⚡4ads>, no custom JS, one exit link.
 *                          Open to every account — the route for new advertisers.
 *   Google App (playable)  ZIP ≤ 5 MB, ad.orientation meta, exitapi.js + ExitApi.exit().
 *   Meta (playable)        one HTML ≤ 2 MB, everything inline, FbPlayableAd.onCTAClick().
 *                          App Installs campaigns only.
 *   MRAID (playable)       one HTML ≤ 5 MB, mraid.js, mraid.open(url) — Unity, AppLovin,
 *                          ironSource, Mintegral, Liftoff.
 *   Web page               one HTML, opens the link — for a site or any other network.
 */

import JSZip from "jszip";

/* ───────────────────────────── templates ───────────────────────────── */

export const TEMPLATES = {
  interactive: [
    {
      id: "carousel",
      label: "Swipe carousel",
      desc: "2–5 cards people swipe or tap through, each with its own picture and line.",
      cards: { min: 2, max: 5, label: (i) => `Card ${i + 1}`, title: true },
      amp: true,
    },
    {
      id: "reveal",
      label: "Tap to reveal",
      desc: "A teaser people tap to uncover your offer underneath.",
      cards: { min: 2, max: 2, label: (i) => (i === 0 ? "Teaser picture" : "Revealed picture"), title: false },
      amp: true,
    },
    {
      id: "beforeafter",
      label: "Before / after slider",
      desc: "People drag a handle to compare two pictures — great for results and makeovers.",
      cards: { min: 2, max: 2, label: (i) => (i === 0 ? "Before" : "After"), title: false },
      amp: false,
    },
  ],
  playable: [
    {
      id: "scratch",
      label: "Scratch & win",
      desc: "People scratch a card to uncover a prize or offer, then tap the button.",
      cards: { min: 1, max: 1, label: () => "Prize picture", title: false },
    },
    {
      id: "catch",
      label: "Tap to catch",
      desc: "A 15-second game: your product falls, people tap to catch it, then see their score and your offer.",
      cards: { min: 1, max: 1, label: () => "Item to catch (your product)", title: false },
      square: true,
    },
  ],
};

export const SIZES = [
  { id: "300x250", w: 300, h: 250, label: "300 × 250 · Medium rectangle" },
  { id: "336x280", w: 336, h: 280, label: "336 × 280 · Large rectangle" },
  { id: "300x600", w: 300, h: 600, label: "300 × 600 · Half page" },
  { id: "320x480", w: 320, h: 480, label: "320 × 480 · Mobile interstitial" },
];

/** Playables are full screen; this is only the shape we preview and crop for. */
export const PLAYABLE_FRAME = { w: 360, h: 640 };

export const TARGETS = {
  interactive: [
    {
      id: "google_amp",
      label: "Google Display — AMPHTML (.zip)",
      note: "Works on any Google Ads account. Upload under Display › Upload display ads.",
      zip: true,
      limit: 600 * 1024,
    },
    {
      id: "google_html5",
      label: "Google Display — HTML5 (.zip)",
      note: "Google only accepts HTML5 uploads from accounts over 90 days old with more than $9,000 lifetime spend.",
      zip: true,
      limit: 600 * 1024,
    },
    {
      id: "html",
      label: "Web page / other networks (.html)",
      note: "One self-contained file — put it on your site or upload it to any network that takes HTML5.",
      zip: false,
      limit: 0,
    },
  ],
  playable: [
    {
      id: "meta",
      label: "Meta — Facebook & Instagram (.html)",
      note: "Meta only runs playables in App Installs campaigns.",
      zip: false,
      limit: 2 * 1024 * 1024,
    },
    {
      id: "google_app",
      label: "Google App campaigns (.zip)",
      note: "For App campaigns (installs). Not for pre-registration or engagement campaigns.",
      zip: true,
      limit: 5 * 1024 * 1024,
    },
    {
      id: "mraid",
      label: "Unity, AppLovin, ironSource, Mintegral (.html)",
      note: "Standard MRAID playable for the app-install networks.",
      zip: false,
      limit: 5 * 1024 * 1024,
    },
    {
      id: "html",
      label: "Web page / other networks (.html)",
      note: "Plays in any browser; the button opens your link.",
      zip: false,
      limit: 0,
    },
  ],
};

export const templateById = (kind, id) =>
  (TEMPLATES[kind] || []).find((t) => t.id === id) || TEMPLATES[kind]?.[0];

export const targetById = (kind, id) =>
  (TARGETS[kind] || []).find((t) => t.id === id) || TARGETS[kind]?.[0];

/* ───────────────────────────── pictures ───────────────────────────── */

const proxied = (src) =>
  typeof src === "string" && /^https?:/i.test(src) ? `/api/proxy-image?url=${encodeURIComponent(src)}` : src;

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("A picture couldn't be loaded."));
    img.src = proxied(src);
  });
}

const canvasBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));

const blobToDataUrl = (blob) =>
  new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.readAsDataURL(blob);
  });

/** Cover-crop a picture to w×h and return a JPEG. */
async function cropJpeg(src, w, h, quality) {
  const img = await loadImg(src);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return canvasBlob(c, "image/jpeg", quality);
}

/** Fit a picture inside a box keeping transparency (logos, cut-out products). */
async function fitPng(src, max) {
  const img = await loadImg(src);
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return canvasBlob(c, "image/png");
}

/** The pixel size each card picture is cut to (2× for sharp screens, capped). */
function cardPixels(kind, tpl, size) {
  if (kind === "playable") {
    if (tpl.square) return { w: 240, h: 240 };
    return { w: 720, h: 720 };
  }
  const k = Math.min(2, 900 / Math.max(size.w, size.h));
  return { w: Math.round(size.w * k), h: Math.round(size.h * k) };
}

/**
 * Turn the picked pictures into files for the ad.
 * @returns {Promise<Array<{ name: string, blob: Blob }>>} cards first, then logo (if any)
 */
async function prepareAssets({ kind, tpl, size, cards, logo }, quality) {
  const px = cardPixels(kind, tpl, size);
  const out = [];
  for (let i = 0; i < cards.length; i += 1) {
    const src = cards[i]?.image;
    if (!src) continue;
    const blob = tpl.square ? await fitPng(src, px.w) : await cropJpeg(src, px.w, px.h, quality);
    out.push({ key: `card${i}`, name: `img/card${i + 1}.${tpl.square ? "png" : "jpg"}`, blob });
  }
  if (logo) {
    try {
      out.push({ key: "logo", name: "img/logo.png", blob: await fitPng(logo, 160) });
    } catch {
      /* a broken logo shouldn't stop the ad */
    }
  }
  return out;
}

/* ───────────────────────────── html ───────────────────────────── */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const jsStr = (s) => JSON.stringify(String(s ?? "")).replace(/</g, "\\u003c");

const safeUrl = (u) => {
  const v = String(u || "").trim();
  if (!v) return "https://example.com";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif`;

/** Readable text colour on top of a brand colour. */
function inkOn(hex) {
  const m = String(hex || "").replace("#", "");
  if (m.length !== 6) return "#fff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.6 ? "#111827" : "#ffffff";
}

/** CSS shared by every template. `--u` is 1% of the ad's short side. */
function baseCss({ kind, size, primary, accent }) {
  const box =
    kind === "playable"
      ? "position:fixed;inset:0;width:100vw;height:100vh;--u:1vmin;"
      : `position:relative;width:${size.w}px;height:${size.h}px;--u:${(Math.min(size.w, size.h) / 100).toFixed(2)}px;`;
  return `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;background:#0f172a;overflow:hidden}
body{font-family:${FONT};-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.ad{${box}overflow:hidden;background:#0f172a;color:#fff;--p:${primary};--pi:${inkOn(primary)};--a:${accent};--ai:${inkOn(accent)}}
.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,23,42,.05) 30%,rgba(15,23,42,.82) 100%)}
.logo{position:absolute;top:calc(var(--u)*4);left:calc(var(--u)*4);height:calc(var(--u)*11);max-width:40%;object-fit:contain;z-index:5}
.hl{font-weight:800;line-height:1.05;letter-spacing:-.01em;font-size:calc(var(--u)*9.5)}
.tx{font-size:calc(var(--u)*5);line-height:1.3;opacity:.92;margin-top:calc(var(--u)*2)}
.cta{display:inline-block;background:var(--p);color:var(--pi);font-weight:800;text-decoration:none;border:0;cursor:pointer;
  font-size:calc(var(--u)*5.2);padding:calc(var(--u)*3.2) calc(var(--u)*6.5);border-radius:calc(var(--u)*10);margin-top:calc(var(--u)*4);
  box-shadow:0 calc(var(--u)*1.5) calc(var(--u)*5) rgba(0,0,0,.35);font-family:inherit}
.copy{position:absolute;left:calc(var(--u)*6);right:calc(var(--u)*6);bottom:calc(var(--u)*6);z-index:4}
.tag{display:inline-block;background:var(--a);color:var(--ai);font-weight:800;font-size:calc(var(--u)*4);
  padding:calc(var(--u)*1.2) calc(var(--u)*3);border-radius:calc(var(--u)*2);margin-bottom:calc(var(--u)*2.5)}
`;
}

/* each template returns { css, body, js } — js is omitted for AMP */

function tplCarousel(ctx) {
  const { cards, src, f, cta, amp, size } = ctx;
  const slides = cards
    .map((c, i) => {
      const img = amp
        ? `<amp-img class="bg" src="${src(`card${i}`)}" layout="fill" object-fit="cover" alt="${esc(c.title || f.headline)}"></amp-img>`
        : `<img class="bg" src="${src(`card${i}`)}" alt="${esc(c.title || f.headline)}">`;
      return `<div class="slide">${img}<div class="shade"></div>
<div class="copy"><div class="hl">${esc(c.title || f.headline)}</div>${
        i === cards.length - 1 ? `<div class="tx">${esc(f.body)}</div>${cta}` : `<div class="tx">${esc(f.body)}</div>`
      }</div></div>`;
    })
    .join("\n");

  const css = `
.slide{position:relative;width:100%;height:100%;flex:0 0 100%;overflow:hidden}
.track{display:flex;width:100%;height:100%;transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.dots{position:absolute;top:calc(var(--u)*6);right:calc(var(--u)*5);display:flex;gap:calc(var(--u)*1.6);z-index:6}
.dots i{width:calc(var(--u)*2.4);height:calc(var(--u)*2.4);border-radius:50%;background:rgba(255,255,255,.45)}
.dots i.on{background:#fff}
.nav{position:absolute;top:50%;transform:translateY(-50%);z-index:6;width:calc(var(--u)*10);height:calc(var(--u)*10);border-radius:50%;
  background:rgba(255,255,255,.9);color:#111827;border:0;font-size:calc(var(--u)*6);font-weight:800;cursor:pointer;line-height:1}
.prev{left:calc(var(--u)*3)}.next{right:calc(var(--u)*3)}
.hint{position:absolute;left:50%;transform:translateX(-50%);top:calc(var(--u)*18);z-index:6;background:rgba(15,23,42,.7);font-size:calc(var(--u)*4);
  padding:calc(var(--u)*1.5) calc(var(--u)*4);border-radius:calc(var(--u)*6);animation:hint 2.4s ease-in-out 3}
@keyframes hint{0%,100%{transform:translateX(-50%)}50%{transform:translateX(-62%)}}
`;

  if (amp) {
    return {
      css,
      body: `<amp-carousel type="slides" layout="fixed" width="${size.w}" height="${size.h}" controls loop>
${slides}
</amp-carousel>`,
    };
  }

  const dots = cards.map((_, i) => `<i${i === 0 ? ' class="on"' : ""}></i>`).join("");
  return {
    css,
    body: `<div class="track" id="track">${slides}</div>
<div class="dots" id="dots">${dots}</div>
<button class="nav prev" id="prev" aria-label="Previous">‹</button>
<button class="nav next" id="next" aria-label="Next">›</button>
<div class="hint" id="hint">Swipe ›</div>`,
    js: `
var n=${cards.length},i=0,t=document.getElementById('track'),d=document.getElementById('dots').children,h=document.getElementById('hint');
function go(k){i=(k+n)%n;t.style.transform='translateX('+(-100*i)+'%)';for(var j=0;j<n;j++)d[j].className=j===i?'on':'';if(h)h.style.display='none';}
document.getElementById('prev').onclick=function(e){e.stopPropagation();go(i-1)};
document.getElementById('next').onclick=function(e){e.stopPropagation();go(i+1)};
var sx=null;t.addEventListener('touchstart',function(e){sx=e.touches[0].clientX},{passive:true});
t.addEventListener('touchend',function(e){if(sx===null)return;var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>30)go(i+(dx<0?1:-1));sx=null});
var auto=setInterval(function(){go(i+1)},3500);t.addEventListener('touchstart',function(){clearInterval(auto)});
document.getElementById('prev').addEventListener('click',function(){clearInterval(auto)});document.getElementById('next').addEventListener('click',function(){clearInterval(auto)});
`,
  };
}

function tplReveal(ctx) {
  const { src, f, cta, amp } = ctx;
  const img = (k, cls) =>
    amp
      ? `<amp-img class="${cls}" src="${src(k)}" layout="fill" object-fit="cover" alt=""></amp-img>`
      : `<img class="${cls}" src="${src(k)}" alt="">`;
  const css = `
.under,.cover{position:absolute;inset:0}
.cover{z-index:8;cursor:pointer;transition:opacity .5s ease,transform .5s ease}
.cover.gone{opacity:0;transform:scale(1.08);pointer-events:none}
.cover .copy{text-align:center}
.tap{display:inline-block;margin-top:calc(var(--u)*4);background:#fff;color:#111827;font-weight:800;font-size:calc(var(--u)*5);
  padding:calc(var(--u)*3) calc(var(--u)*6);border-radius:calc(var(--u)*10);animation:pulse 1.4s ease-in-out infinite}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
`;
  const under = `<div class="under">${img("card1", "bg")}<div class="shade"></div>
<div class="copy"><span class="tag">Unlocked</span><div class="hl">${esc(f.body)}</div>${cta}</div></div>`;
  const cover = (attrs) => `<div class="cover" id="cover" ${attrs}>${img("card0", "bg")}<div class="shade"></div>
<div class="copy"><div class="hl">${esc(f.headline)}</div><span class="tap">Tap to reveal</span></div></div>`;

  if (amp) {
    return { css, body: under + cover(`role="button" tabindex="0" on="tap:cover.hide"`) };
  }
  return {
    css,
    body: under + cover(`role="button" tabindex="0"`),
    js: `var c=document.getElementById('cover');c.onclick=function(){c.className+=' gone'};`,
  };
}

function tplBeforeAfter(ctx) {
  const { src, f, cta } = ctx;
  return {
    css: `
.ba{position:absolute;inset:0;touch-action:none;cursor:ew-resize}
.after{position:absolute;inset:0;clip-path:inset(0 0 0 50%)}
.bar{position:absolute;top:0;bottom:0;left:50%;width:calc(var(--u)*1);background:#fff;transform:translateX(-50%);z-index:5}
.knob{position:absolute;top:42%;left:50%;transform:translate(-50%,-50%);width:calc(var(--u)*13);height:calc(var(--u)*13);border-radius:50%;
  background:#fff;color:#111827;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:calc(var(--u)*5);z-index:6;
  box-shadow:0 calc(var(--u)*1) calc(var(--u)*4) rgba(0,0,0,.35)}
.lbl{position:absolute;top:calc(var(--u)*18);z-index:5;font-weight:800;font-size:calc(var(--u)*4);background:rgba(15,23,42,.7);
  padding:calc(var(--u)*1.3) calc(var(--u)*3);border-radius:calc(var(--u)*2)}
.lb{left:calc(var(--u)*4)}
.ad>.copy{z-index:7}.la{right:calc(var(--u)*4);background:var(--p);color:var(--pi)}
`,
    body: `<div class="ba" id="ba">
<img class="bg" src="${src("card0")}" alt="Before">
<div class="after" id="after"><img class="bg" src="${src("card1")}" alt="After"></div>
<div class="bar" id="bar"></div><div class="knob" id="knob">‹ ›</div>
<span class="lbl lb">Before</span><span class="lbl la">After</span>
<div class="shade" style="pointer-events:none"></div>
</div>
<div class="copy"><div class="hl">${esc(f.headline)}</div><div class="tx">${esc(f.body)}</div>${cta}</div>`,
    js: `
var ba=document.getElementById('ba'),af=document.getElementById('after'),bar=document.getElementById('bar'),kn=document.getElementById('knob'),drag=false,moved=false;
function set(p){p=Math.max(2,Math.min(98,p));af.style.clipPath='inset(0 0 0 '+p+'%)';af.style.webkitClipPath='inset(0 0 0 '+p+'%)';bar.style.left=p+'%';kn.style.left=p+'%';}
function at(e){var r=ba.getBoundingClientRect();var x=(e.touches?e.touches[0].clientX:e.clientX)-r.left;set(x/r.width*100);moved=true;}
ba.addEventListener('pointerdown',function(e){drag=true;at(e)});window.addEventListener('pointermove',function(e){if(drag)at(e)});window.addEventListener('pointerup',function(){drag=false});
ba.addEventListener('touchstart',function(e){at(e)},{passive:true});ba.addEventListener('touchmove',function(e){at(e)},{passive:true});
var s=0;var demo=setInterval(function(){if(moved){clearInterval(demo);return}s+=0.06;set(50+30*Math.sin(s))},30);setTimeout(function(){clearInterval(demo);if(!moved)set(50)},4200);
`,
  };
}

function tplScratch(ctx) {
  const { src, f, cta } = ctx;
  return {
    css: `
.stage{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(var(--u)*6);
  background:radial-gradient(circle at 50% 30%,var(--p),#0f172a 75%)}
.title{text-align:center;margin-bottom:calc(var(--u)*5)}
.card{position:relative;width:calc(var(--u)*78);height:calc(var(--u)*78);border-radius:calc(var(--u)*5);overflow:hidden;
  box-shadow:0 calc(var(--u)*2) calc(var(--u)*8) rgba(0,0,0,.45);background:#fff}
.prize{position:absolute;inset:0;display:flex;align-items:flex-end}
.prize .pt{position:relative;z-index:2;width:100%;padding:calc(var(--u)*5);font-weight:800;font-size:calc(var(--u)*7);line-height:1.1;
  background:linear-gradient(0deg,rgba(15,23,42,.88),rgba(15,23,42,0))}
#sc{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:pointer;z-index:3;transition:opacity .5s}
.end{text-align:center;opacity:0;transform:translateY(calc(var(--u)*3));transition:opacity .4s,transform .4s;pointer-events:none}
.end.on{opacity:1;transform:none;pointer-events:auto}
.hand{font-size:calc(var(--u)*4.4);opacity:.85;margin-top:calc(var(--u)*4)}
`,
    body: `<div class="stage">
<div class="title"><div class="hl">${esc(f.headline)}</div><div class="hand" id="hand">Scratch the card with your finger</div></div>
<div class="card"><div class="prize"><img class="bg" src="${src("card0")}" alt=""><div class="pt">${esc(f.body)}</div></div><canvas id="sc"></canvas></div>
<div class="end" id="end">${cta}</div>
</div>`,
    js: `
var c=document.getElementById('sc'),x=c.getContext('2d'),done=false,down=false;
function paint(){var r=c.getBoundingClientRect(),d=window.devicePixelRatio||1;c.width=r.width*d;c.height=r.height*d;x.scale(d,d);
var g=x.createLinearGradient(0,0,r.width,r.height);g.addColorStop(0,'#cbd5e1');g.addColorStop(.5,'#f1f5f9');g.addColorStop(1,'#94a3b8');
x.fillStyle=g;x.fillRect(0,0,r.width,r.height);x.fillStyle='#475569';x.font='800 '+Math.round(r.width*.09)+'px ${FONT.replace(/"/g, "")}';
x.textAlign='center';x.textBaseline='middle';x.fillText('SCRATCH HERE',r.width/2,r.height/2);x.globalCompositeOperation='destination-out';}
function pt(e){var r=c.getBoundingClientRect(),p=e.touches?e.touches[0]:e;return[p.clientX-r.left,p.clientY-r.top,r.width];}
function rub(e){if(!down||done)return;var p=pt(e);x.beginPath();x.arc(p[0],p[1],p[2]*.09,0,Math.PI*2);x.fill();check();}
var n=0;function check(){if(++n%8)return;var d=x.getImageData(0,0,c.width,c.height).data,clear=0;for(var i=3;i<d.length;i+=64)if(d[i]===0)clear++;
if(clear/(d.length/64)>.5)finish();}
function finish(){if(done)return;done=true;c.style.opacity=0;setTimeout(function(){c.style.display='none'},500);document.getElementById('end').className='end on';document.getElementById('hand').style.visibility='hidden';}
c.addEventListener('pointerdown',function(e){down=true;rub(e)});c.addEventListener('pointermove',rub);window.addEventListener('pointerup',function(){down=false});
c.addEventListener('touchstart',function(e){down=true;rub(e)},{passive:true});c.addEventListener('touchmove',rub,{passive:true});
setTimeout(paint,30);window.addEventListener('resize',function(){if(!done){x.globalCompositeOperation='source-over';x.setTransform(1,0,0,1,0,0);paint()}});
`,
  };
}

function tplCatch(ctx) {
  const { src, f, cta } = ctx;
  return {
    css: `
.stage{position:absolute;inset:0;background:radial-gradient(circle at 50% 20%,var(--p),#0f172a 80%);overflow:hidden}
.hud{position:absolute;top:calc(var(--u)*4);right:calc(var(--u)*4);display:flex;gap:calc(var(--u)*2.5);z-index:5;font-weight:800;font-size:calc(var(--u)*5)}
.hud span{background:rgba(15,23,42,.55);padding:calc(var(--u)*1.5) calc(var(--u)*4);border-radius:calc(var(--u)*6)}
.it{position:absolute;left:0;top:0;width:calc(var(--u)*20);height:calc(var(--u)*20);object-fit:contain;cursor:pointer;will-change:transform;
  filter:drop-shadow(0 calc(var(--u)*1) calc(var(--u)*2) rgba(0,0,0,.4))}
.pop{position:absolute;font-weight:800;font-size:calc(var(--u)*6);color:#fde047;pointer-events:none;transition:transform .6s,opacity .6s}
.panel{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
  padding:calc(var(--u)*8);background:rgba(15,23,42,.72);z-index:8}
.panel img{width:calc(var(--u)*34);height:calc(var(--u)*34);object-fit:contain;margin-bottom:calc(var(--u)*4)}
.play{background:#fff;color:#111827;border:0;font-weight:800;font-size:calc(var(--u)*6);padding:calc(var(--u)*3.5) calc(var(--u)*9);
  border-radius:calc(var(--u)*10);margin-top:calc(var(--u)*5);cursor:pointer;font-family:inherit;animation:pulse 1.4s ease-in-out infinite}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
.hide{display:none}
`,
    body: `<div class="stage" id="st">
<div class="hud"><span id="sc">0 caught</span><span id="tm">15s</span></div>
<div class="panel" id="start"><img src="${src("card0")}" alt=""><div class="hl">${esc(f.headline)}</div><div class="tx">Tap them before they hit the ground</div><button class="play" id="go">Play</button></div>
<div class="panel hide" id="over"><img src="${src("card0")}" alt=""><div class="hl" id="res"></div><div class="tx">${esc(f.body)}</div>${cta}</div>
</div>`,
    js: `
var st=document.getElementById('st'),sc=0,left=15,items=[],run=false,last=0,spawn=0,SRC=${jsStr(src("card0"))};
function add(){var im=document.createElement('img');im.src=SRC;im.className='it';var w=st.clientWidth,s=Math.min(w,st.clientHeight)*.2;
var o={el:im,x:Math.random()*(w-s),y:-s,v:(st.clientHeight/(2.6+Math.random()*1.4)),r:Math.random()*40-20,s:s};
im.addEventListener('pointerdown',function(e){e.preventDefault();hit(o)});st.appendChild(im);items.push(o);}
function hit(o){if(!run||o.dead)return;o.dead=true;sc++;document.getElementById('sc').textContent=sc+' caught';var p=document.createElement('div');
p.className='pop';p.textContent='+1';p.style.left=(o.x+o.s/3)+'px';p.style.top=o.y+'px';st.appendChild(p);
requestAnimationFrame(function(){p.style.transform='translateY(-40px)';p.style.opacity=0});setTimeout(function(){p.remove()},650);o.el.remove();}
function loop(t){if(!run)return;var dt=Math.min(.05,(t-(last||t))/1000);last=t;spawn-=dt;if(spawn<=0){add();spawn=.55+Math.random()*.35}
left-=dt;document.getElementById('tm').textContent=Math.ceil(Math.max(0,left))+'s';
items=items.filter(function(o){if(o.dead)return false;o.y+=o.v*dt;o.el.style.transform='translate('+o.x+'px,'+o.y+'px) rotate('+o.r+'deg)';
if(o.y>st.clientHeight){o.el.remove();return false}return true});if(left<=0)return end();requestAnimationFrame(loop);}
function end(){run=false;items.forEach(function(o){o.el.remove()});items=[];document.getElementById('res').textContent='You caught '+sc+'!';
document.getElementById('over').className='panel';}
document.getElementById('go').onclick=function(){document.getElementById('start').className='panel hide';sc=0;left=15;last=0;spawn=0;run=true;requestAnimationFrame(loop);};
`,
  };
}

const BUILDERS = {
  carousel: tplCarousel,
  reveal: tplReveal,
  beforeafter: tplBeforeAfter,
  scratch: tplScratch,
  catch: tplCatch,
};

/** The click-out for each network — every button in the ad uses this one exit. */
function exitFor(targetId, url) {
  switch (targetId) {
    case "google_html5":
      return { head: `<script>var clickTag=${jsStr(url)};</script>`, call: "window.open(window.clickTag,'_blank')" };
    case "meta":
      return {
        head: "",
        call: `(window.FbPlayableAd&&FbPlayableAd.onCTAClick?FbPlayableAd.onCTAClick():window.open(${jsStr(url)},'_blank'))`,
      };
    case "mraid":
      return {
        head: `<script src="mraid.js"></script>`,
        call: `(window.mraid&&mraid.open?mraid.open(${jsStr(url)}):window.open(${jsStr(url)},'_blank'))`,
      };
    case "google_app":
      return {
        head: `<script type="text/javascript" src="https://tpc.googlesyndication.com/pagead/gadgets/html5/api/exitapi.js"></script>`,
        call: `(window.ExitApi?ExitApi.exit():window.open(${jsStr(url)},'_blank'))`,
      };
    default:
      return { head: "", call: `window.open(${jsStr(url)},'_blank')` };
  }
}

/**
 * The ad's HTML.
 * @param {object} spec   { kind, templateId, sizeId, fields:{headline,body,cta,url,primary,accent}, cards:[{image,title}], logo }
 * @param {string} targetId
 * @param {(key:string)=>string} src  where each picture lives ("img/card1.jpg" or a data: URL)
 * @param {boolean} hasLogo
 */
function renderHtml(spec, targetId, src, hasLogo) {
  const kind = spec.kind;
  const tpl = templateById(kind, spec.templateId);
  const size = kind === "playable" ? PLAYABLE_FRAME : SIZES.find((s) => s.id === spec.sizeId) || SIZES[0];
  const amp = targetId === "google_amp" && tpl.amp;
  const f = spec.fields || {};
  const url = safeUrl(f.url);
  const exit = exitFor(targetId, url);
  const cards = (spec.cards || []).slice(0, tpl.cards.max);

  const cta = amp
    ? `<a class="cta" href="${esc(url)}" target="_blank">${esc(f.cta || "Learn more")}</a>`
    : `<button class="cta" type="button" onclick="${esc(exit.call)}">${esc(f.cta || "Learn more")}</button>`;

  const part = BUILDERS[tpl.id]({ cards, src, f, cta, amp, size, kind });
  const css = baseCss({ kind, size, primary: f.primary || "#1447e6", accent: f.accent || "#fde047" }) + part.css;
  const logo = hasLogo
    ? amp
      ? `<amp-img class="logo" src="${src("logo")}" width="120" height="40" layout="fixed" object-fit="contain" alt=""></amp-img>`
      : `<img class="logo" src="${src("logo")}" alt="">`
    : "";
  const title = esc(f.headline || "Ad");

  if (amp) {
    const ampCss = css
      .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "")
      .replace(/animation:[^;}]+;?/g, "")
      .replace(/transition:[^;}]+;?/g, "");
    return `<!doctype html>
<html ⚡4ads>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,minimum-scale=1">
<meta name="ad.size" content="width=${size.w},height=${size.h}">
<title>${title}</title>
<style amp4ads-boilerplate>body{visibility:hidden}</style>
<script async src="https://cdn.ampproject.org/amp4ads-v0.js"></script>
${tpl.id === "carousel" ? `<script async custom-element="amp-carousel" src="https://cdn.ampproject.org/v0/amp-carousel-0.1.js"></script>` : ""}
<style amp-custom>${ampCss.replace(/\s*\n\s*/g, "")}</style>
</head>
<body>
<div class="ad">${part.body}${logo}</div>
</body>
</html>
`;
  }

  const head = [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">`,
    kind === "interactive" ? `<meta name="ad.size" content="width=${size.w},height=${size.h}">` : "",
    targetId === "google_app" ? `<meta name="ad.orientation" content="portrait">` : "",
    `<title>${title}</title>`,
    exit.head,
    `<style>${css}</style>`,
  ]
    .filter(Boolean)
    .join("\n");

  // MRAID networks want the ad to wait until the container says it's ready.
  const boot =
    targetId === "mraid"
      ? `function boot(){${part.js || ""}}
if(window.mraid&&mraid.getState&&mraid.getState()==='loading'){mraid.addEventListener('ready',boot)}else{boot()}`
      : part.js || "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
${head}
</head>
<body>
<div class="ad">${part.body}${logo}</div>
${boot ? `<script>(function(){${boot}})();</script>` : ""}
</body>
</html>
`;
}

/* ───────────────────────────── public api ───────────────────────────── */

/** What's still missing before this ad can be built; empty when it's ready. */
export function missingFor(spec) {
  const tpl = templateById(spec.kind, spec.templateId);
  const cards = (spec.cards || []).slice(0, tpl.cards.max);
  const out = [];
  const filled = cards.filter((c) => c?.image).length;
  if (filled < tpl.cards.min || cards.slice(0, tpl.cards.min).some((c) => !c?.image)) {
    out.push(tpl.cards.min === 1 ? "a picture" : `pictures for ${tpl.cards.min === tpl.cards.max ? "both" : `at least ${tpl.cards.min}`} cards`);
  }
  if (!String(spec.fields?.headline || "").trim()) out.push("a headline");
  if (!String(spec.fields?.url || "").trim()) out.push("a link");
  return out;
}

/** Only the cards that have a picture, in order — what actually goes in the ad. */
const usedCards = (spec) => {
  const tpl = templateById(spec.kind, spec.templateId);
  return (spec.cards || []).slice(0, tpl.cards.max).filter((c) => c?.image);
};

/** HTML for the on-screen preview (pictures inlined, plain web click-out). */
export async function buildPreviewHtml(spec) {
  const tpl = templateById(spec.kind, spec.templateId);
  const size = SIZES.find((s) => s.id === spec.sizeId) || SIZES[0];
  const cards = usedCards(spec);
  const assets = await prepareAssets({ kind: spec.kind, tpl, size, cards, logo: spec.logo }, 0.8);
  const map = {};
  for (const a of assets) map[a.key] = await blobToDataUrl(a.blob);
  return renderHtml({ ...spec, cards }, "html", (k) => map[k] || "", !!map.logo);
}

/**
 * Build the file for a network. Pictures are re-compressed until the file fits
 * that network's size limit.
 * @returns {Promise<{ blob: Blob, fileName: string, bytes: number, limit: number, fits: boolean }>}
 */
export async function buildAdPackage(spec, targetId) {
  const kind = spec.kind;
  const tpl = templateById(kind, spec.templateId);
  const target = targetById(kind, targetId);
  const size = SIZES.find((s) => s.id === spec.sizeId) || SIZES[0];
  const cards = usedCards(spec);
  const slug =
    String(spec.fields?.headline || tpl.label)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "ad";
  const sizeTag = kind === "interactive" ? `-${size.id}` : "";
  const base = `${slug}-${tpl.id}${sizeTag}-${target.id.replace("_", "-")}`;

  let blob = null;
  for (const quality of [0.82, 0.7, 0.58, 0.45, 0.35]) {
    const assets = await prepareAssets({ kind, tpl, size, cards, logo: spec.logo }, quality);
    const hasLogo = assets.some((a) => a.key === "logo");

    if (target.zip) {
      const names = Object.fromEntries(assets.map((a) => [a.key, a.name]));
      const html = renderHtml({ ...spec, cards }, target.id, (k) => names[k] || "", hasLogo);
      const zip = new JSZip();
      zip.file("index.html", html);
      for (const a of assets) zip.file(a.name, a.blob);
      blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 9 } });
    } else {
      const map = {};
      for (const a of assets) map[a.key] = await blobToDataUrl(a.blob);
      const html = renderHtml({ ...spec, cards }, target.id, (k) => map[k] || "", hasLogo);
      blob = new Blob([html], { type: "text/html" });
    }
    if (!target.limit || blob.size <= target.limit) break;
  }

  return {
    blob,
    fileName: `${base}.${target.zip ? "zip" : "html"}`,
    bytes: blob.size,
    limit: target.limit,
    fits: !target.limit || blob.size <= target.limit,
  };
}

export const formatBytes = (n) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
