const pptxgen = require("pptxgenjs");
const SK = "C:/Users/Faber/.claude/skills/synced/3b17d2e7-0c63-47fd-9e3b-491cf505f48c_1ac6a45e-17dc-46a0-a074-090c80e30ea6/pptx";
const { applyTheme } = require(SK + "/scripts/apply_theme.js");

const THEME = { name: "SymBIoT", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1:"16262E", lt1:"FFFFFF", dk2:"0B3C49", lt2:"E8F3F2", accent1:"0F766E", accent2:"2A9D8F",
    accent3:"E8604C", accent4:"3B6EA5", accent5:"6B5BB5", accent6:"E9A93B", hlink:"0F766E", folHlink:"6B5BB5" } };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "SymBIoT Architecture";
const C = pres.SchemeColor, S = pres.ShapeType;

pres.defineSlideMaster({ title: "TITLE_ONLY", background: { color: C.background1 },
  objects: [{ placeholder: { options: { name: "title", type: "title", x:0.5, y:0.3, w:12.33, h:0.8,
      fontSize:32, bold:true, color: C.text2, align:"left", valign:"middle", margin:0 }, text:"" } }],
  slideNumber: { x:12.3, y:7.1, w:0.6, h:0.3, fontSize:10, color: C.text1 } });

const box = (s, o) => s.addShape(o.shape || S.roundRect, Object.assign({ rectRadius:0.08 }, o));
const txt = (s, t, o) => s.addText(t, Object.assign({ isTextBox:true, margin:0, valign:"middle" }, o));

// ---------- Slide 1: functional architecture ----------
{
  const s = pres.addSlide({ masterName:"TITLE_ONLY" });
  s.addText("Functional architecture: four layers, one security fabric", { placeholder:"title" });
  const layers = [
    { n:"Access layer", c:C.accent4, d:"The single front door: authenticated APIs, dashboards and apps for families and carers, and hooks into enterprise systems.",
      chips:["API gateway","Dashboards & apps","Enterprise integrations"] },
    { n:"Core platform services", c:C.accent1, d:"Where readings become insight: stream processing and rules raise alerts; analytics score wellbeing; tenancy and billing keep accounts separate.",
      chips:["Stream processing","Rules & alerts","Storage","Device management","Tenant & billing","Analytics"] },
    { n:"Ingestion & identity", c:C.accent2, d:"Terminates device protocols, authenticates every device individually, and decouples devices from the backend through a broker.",
      chips:["Protocol termination","Per-device authentication","Message broker"] },
    { n:"Device layer", c:C.accent6, d:"Sensors, edge gateways and the connectivity that carries their data.",
      chips:["Sensors & wearables","Edge gateways","Connectivity"] },
  ];
  const y0 = 1.3, h = 1.2, gap = 0.25;
  layers.forEach((L, i) => {
    const y = y0 + i*(h+gap);
    box(s, { x:0.5, y, w:1.9, h, fill:{ color:L.c }, objectName:"Layer name "+L.n });
    txt(s, L.n, { x:0.6, y, w:1.7, h, fontSize:16, bold:true, color: i===3 ? C.text1 : C.background1, align:"left", objectName:"Layer label "+L.n });
    box(s, { x:2.5, y, w:4.7, h, fill:{ color:C.background2 }, objectName:"Components panel "+L.n });
    const cols = L.chips.length > 3 ? 3 : L.chips.length, rows = Math.ceil(L.chips.length/cols);
    const pw = 4.7-0.3, cw = (pw-(cols-1)*0.1)/cols, ch = (h-0.3-(rows-1)*0.1)/rows;
    L.chips.forEach((t, k) => {
      const r = Math.floor(k/cols), c = k%cols;
      box(s, { x:2.65+c*(cw+0.1), y:y+0.15+r*(ch+0.1), w:cw, h:ch, fill:{ color:C.background1 }, line:{ color:L.c, width:1.25 }, objectName:"Component "+t });
      txt(s, t, { x:2.65+c*(cw+0.1)+0.05, y:y+0.15+r*(ch+0.1), w:cw-0.1, h:ch, fontSize:12, bold:true, color:C.text1, align:"center", objectName:"Component label "+t });
    });
    txt(s, L.d, { x:7.4, y, w:3.9, h, fontSize:12, color:C.text1, align:"left", objectName:"Description "+L.n });
    if (i < 3) s.addShape(S.upArrow, { x:1.3, y:y+h+0.03, w:0.3, h:gap-0.06, fill:{ color:C.text2 }, line:{ color:C.text2, width:0 }, objectName:"Data flow arrow "+(i+1) });
  });
  const ty = y0, th = 4*h+3*gap;
  box(s, { x:11.5, y:ty, w:1.33, h:th, fill:{ color:C.text2 }, objectName:"Cross-cutting band" });
  txt(s, "Cross-cutting", { x:11.55, y:ty+0.15, w:1.23, h:0.35, fontSize:12, bold:true, color:C.background1, align:"center", objectName:"Cross-cutting title" });
  const cc = ["Security","Observability","Tenant isolation"];
  cc.forEach((t,k)=>{
    const yy = ty+0.65+k*1.45;
    box(s, { x:11.6, y:yy, w:1.13, h:1.25, fill:{ color:C.background2 }, objectName:"Cross-cutting "+t });
    txt(s, t, { x:11.62, y:yy, w:1.09, h:1.25, fontSize:12, bold:true, color:C.text2, align:"center", objectName:"Cross-cutting label "+t });
  });
  txt(s, "Security, observability and tenant isolation apply to every layer.", { x:0.5, y:7.05, w:10.8, h:0.3, fontSize:11, italic:true, color:C.text1, align:"left", objectName:"Footnote" });
  s.addNotes("Read bottom-up: data originates at the device layer, is authenticated and buffered at ingestion, processed and stored by core services, and exposed through the access layer. Security, observability and tenant isolation are enforced at every layer rather than bolted on.");
}

// ---------- Slide 2: software architecture ----------
{
  const s = pres.addSlide({ masterName:"TITLE_ONLY" });
  s.addText("Software architecture: from device API to delivery", { placeholder:"title" });
  const st = [
    { h:"Device API", c:C.accent6, dark:true, b:["Wearables & sensors","Android Health Connect","Capacitor background sync","Device pairing & discovery"] },
    { h:"Data flow", c:C.accent2, b:["HTTPS + JWT","Edge Function: device-ingest","Normalised type / value / unit","UTC timestamps","Realtime WebSocket"] },
    { h:"Processing", c:C.accent1, b:["Edge Functions (Deno)","ILQ / IRQ scoring","Medication analytics","Geofence & dwell alerts","Scheduled jobs (cron)"] },
    { h:"AI", c:C.accent5, b:["Llama 4 Maverick on NVIDIA API","Care chatbot via secure proxy","Gemini fallback","Trend analysis & reports"] },
    { h:"Storage", c:C.accent4, b:["PostgreSQL (Supabase)","Time-series device_data","Row-level security","Auth & user roles"] },
    { h:"Delivery", c:C.accent3, b:["React + TypeScript web app","Android app (Capacitor)","FCM push alerts","Email & PDF reports","Maps, i18n"] },
  ];
  const x0 = 0.5, W = 12.33, gx = 0.3, cw = (W-5*gx)/6, y = 1.35;
  st.forEach((c, i) => {
    const x = x0 + i*(cw+gx);
    box(s, { x, y, w:cw, h:0.6, fill:{ color:c.c }, objectName:"Stage header "+c.h });
    txt(s, (i+1)+"  "+c.h, { x:x+0.05, y, w:cw-0.1, h:0.6, fontSize:16, bold:true, color:c.dark?C.text1:C.background1, align:"center", objectName:"Stage title "+c.h });
    box(s, { x, y:y+0.7, w:cw, h:3.9, fill:{ color:C.background2 }, objectName:"Stage card "+c.h });
    s.addText(c.b.map((t,k)=>({ text:t, options:{ bullet:true, breakLine:k<c.b.length-1, paraSpaceAfter:8 } })),
      { x:x+0.1, y:y+0.8, w:cw-0.2, h:3.7, fontSize:12, color:C.text1, align:"left", valign:"top", margin:0, isTextBox:true, objectName:"Stage detail "+c.h });
    if (i<5) s.addShape(S.rightArrow, { x:x+cw+0.03, y:y+0.15, w:gx-0.06, h:0.3, fill:{ color:C.text2 }, line:{ color:C.text2, width:0 }, objectName:"Flow arrow "+(i+1) });
  });
  const by = 6.2;
  box(s, { x:0.5, y:by, w:12.33, h:0.8, fill:{ color:C.text2 }, objectName:"Cloud strip" });
  txt(s, "Cloud & platform", { x:0.7, y:by, w:1.9, h:0.8, fontSize:14, bold:true, color:C.background1, align:"left", objectName:"Cloud strip title" });
  txt(s, "Supabase (managed Postgres, Auth, Edge Functions, Realtime)   •   Netlify CDN hosting   •   Firebase Cloud Messaging   •   Resend email   •   NVIDIA / Google AI APIs",
    { x:2.6, y:by, w:10.1, h:0.8, fontSize:12, color:C.background1, align:"left", objectName:"Cloud strip content" });
  s.addNotes("Left to right is the life of a reading: it is read from the device or health platform, sent over authenticated HTTPS to serverless functions, normalised, scored and checked against rules, enriched by AI, stored in Postgres with row-level security, and delivered to web, mobile, push and email.");
}

(async () => {
  await pres.writeFile({ fileName: "SymBIoT_Architecture.pptx" });
  await applyTheme("SymBIoT_Architecture.pptx", THEME);
  console.log("done");
})();
