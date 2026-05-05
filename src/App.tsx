import { useState, useEffect, useRef } from "react";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ─── Firebase ──────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDCsdaQCgk89EsHA9er1hF2zV6psZJpvbw",
  authDomain: "home-plan-78546.firebaseapp.com",
  projectId: "home-plan-78546",
  storageBucket: "home-plan-78546.firebasestorage.app",
  messagingSenderId: "458178780544",
  appId: "1:458178780544:web:cb4748b65621b506e2b565",
};
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
const DATA_DOC = doc(db, "planner", "shared");

// ─── Constants ─────────────────────────────────────────────────────────────
const DEFAULT_ROOMS = [
  { id: "entrance", name: "Entrance Hall", emoji: "🚪" },
  { id: "sitting", name: "Sitting Room", emoji: "🛋️" },
  { id: "dining", name: "Dining Room", emoji: "🍽️" },
  { id: "kitchen", name: "Kitchen", emoji: "🍳" },
  { id: "downstairs-bath", name: "Downstairs Bathroom", emoji: "🚿" },
  { id: "bedroom1", name: "Bedroom 1", emoji: "🛏️" },
  { id: "bedroom2", name: "Bedroom 2", emoji: "🛏️" },
  { id: "bedroom3", name: "Bedroom 3", emoji: "🛏️" },
  { id: "upstairs-bath", name: "Upstairs Bathroom", emoji: "🛁" },
];
const CATEGORIES = [
  { id: "furniture", label: "Furniture", icon: "🪑" },
  { id: "works", label: "Works", icon: "🔨" },
];
const EMOJIS = ["🏠","🚪","🛋️","🍽️","🍳","🚿","🛁","🛏️","🪴","📚","🎨","🪟","🏋️","🧺"];


function genId() { return Math.random().toString(36).slice(2, 9); }
function fmt(n) { return "€" + Number(n).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function parseCost(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }
function http(url) { if (!url) return url; return url.startsWith("http") ? url : "https://" + url; }

// ─── Theme ─────────────────────────────────────────────────────────────────
function makeTheme(dark) {
  return dark ? {
    bg: "#1a1612", card: "#252018", border: "#3a3228", text: "#f0e8dc",
    sub: "#9a8f82", muted: "#5a5248", inputBg: "#1f1b16", inputBorder: "#3a3228",
    headerBg: "#0f0d0a", navBg: "#1a1612", navBorder: "#2a2520",
    pillBg: "#2a2520", accent: "#d4a843", green: "#7db87a", red: "#e07070",
  } : {
    bg: "#f5f0eb", card: "#ffffff", border: "#e8e0d5", text: "#2c2416",
    sub: "#8a8075", muted: "#c5bdb0", inputBg: "#ffffff", inputBorder: "#d5ccc0",
    headerBg: "#2c2416", navBg: "#ffffff", navBorder: "#e8e0d5",
    pillBg: "#e8e0d5", accent: "#d4a843", green: "#7db87a", red: "#c04040",
  };
}

// ─── Ring ──────────────────────────────────────────────────────────────────
function Ring({ pct, size = 72, stroke = 7, color = "#d4a843", label, sub, th }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={th.pillBg} strokeWidth={stroke} />
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
            strokeDasharray={`${(pct/100)*c} ${c}`} strokeLinecap="round"
            style={{ transition: "stroke-dasharray 0.6s ease" }} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: "bold", color: th.text }}>{pct}%</div>
      </div>
      {label && <div style={{ fontSize: 12, color: th.text, textAlign: "center" }}>{label}</div>}
      {sub && <div style={{ fontSize: 11, color: th.sub, textAlign: "center" }}>{sub}</div>}
    </div>
  );
}

// ─── Dashboard ─────────────────────────────────────────────────────────────
function Dashboard({ rooms, items, onGoToRoom, th }) {
  function stats(id) {
    const f = items[id]?.furniture||[], w = items[id]?.works||[];
    const cost = f.reduce((s,i)=>s+parseCost(i.cost),0);
    const costDone = f.filter(i=>i.done).reduce((s,i)=>s+parseCost(i.cost),0);
    return { fT:f.length, fD:f.filter(i=>i.done).length, wT:w.length, wD:w.filter(i=>i.done).length, cost, costDone };
  }
  const all = rooms.map(r=>({r,...stats(r.id)}));
  const fT=all.reduce((s,x)=>s+x.fT,0), fD=all.reduce((s,x)=>s+x.fD,0);
  const wT=all.reduce((s,x)=>s+x.wT,0), wD=all.reduce((s,x)=>s+x.wD,0);
  const gc=all.reduce((s,x)=>s+x.cost,0), sc=all.reduce((s,x)=>s+x.costDone,0);
  const tot=fT+wT, don=fD+wD;
  const ovPct=tot>0?Math.round((don/tot)*100):0;
  const fPct=fT>0?Math.round((fD/fT)*100):0;
  const wPct=wT>0?Math.round((wD/wT)*100):0;
  const attention=[...all].map(x=>({...x,rem:(x.fT-x.fD)+(x.wT-x.wD)})).filter(x=>x.rem>0).sort((a,b)=>b.rem-a.rem).slice(0,5);
  const furthest=[...all].filter(x=>x.fT+x.wT>0).map(x=>({...x,pct:Math.round(((x.fD+x.wD)/(x.fT+x.wT))*100)})).sort((a,b)=>b.pct-a.pct).slice(0,5);
  const maxCost=Math.max(...all.map(x=>x.cost),1);

  const card = { background:th.card, border:`1.5px solid ${th.border}`, borderRadius:14 };

  return (
    <div style={{ padding:"20px 16px 100px", maxWidth:600, margin:"0 auto" }}>
      <div style={{ marginBottom:20 }}>
        <h2 style={{ margin:"0 0 3px", fontSize:22, fontWeight:"normal", color:th.text }}>📊 Dashboard</h2>
        <div style={{ fontSize:13, color:th.sub }}>Your home move at a glance</div>
      </div>

      {tot===0 ? (
        <div style={{ textAlign:"center", padding:"60px 20px", color:th.sub, border:`1.5px dashed ${th.border}`, borderRadius:16 }}>
          <div style={{ fontSize:48, marginBottom:12 }}>🏠</div>
          <div style={{ fontSize:15, marginBottom:6, color:th.text }}>Nothing tracked yet!</div>
          <div style={{ fontSize:13 }}>Tap <strong>Rooms</strong> below to start.</div>
        </div>
      ) : (<>
        {/* Still to Buy hero */}
        {gc > 0 && (<>
          <div style={{ background:gc-sc>0?"#2c2416":th.card, border:`1.5px solid ${gc-sc>0?"#2c2416":th.green}`, borderRadius:16, padding:"20px", marginBottom:12, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div>
              <div style={{ fontSize:12, letterSpacing:2, textTransform:"uppercase", opacity:0.6, color:gc-sc>0?"#f5f0eb":th.green, marginBottom:6 }}>Still to Buy</div>
              <div style={{ fontSize:34, fontWeight:"bold", color:gc-sc>0?"#f5f0eb":th.green, lineHeight:1 }}>{fmt(gc-sc)}</div>
              <div style={{ fontSize:12, marginTop:6, color:gc-sc>0?"rgba(255,255,255,0.55)":th.green }}>{gc-sc>0?`${fmt(sc)} of ${fmt(gc)} acquired`:"🎉 Everything acquired!"}</div>
            </div>
            <div style={{ fontSize:44, opacity:0.8 }}>{gc-sc>0?"🛒":"✅"}</div>
          </div>
          <div style={{ ...card, padding:"16px", marginBottom:12 }}>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:th.sub, marginBottom:8 }}>
              <span>Acquired: <strong style={{ color:th.green }}>{fmt(sc)}</strong></span>
              <span>Total: <strong style={{ color:th.text }}>{fmt(gc)}</strong></span>
            </div>
            <div style={{ height:10, background:th.pillBg, borderRadius:5 }}>
              <div style={{ height:"100%", width:`${Math.min((sc/gc)*100,100)}%`, background:sc>=gc?th.green:th.accent, borderRadius:5, transition:"width 0.5s ease" }} />
            </div>
            <div style={{ fontSize:11, color:th.sub, marginTop:6, textAlign:"right" }}>{Math.round((sc/gc)*100)}% of budget acquired</div>
          </div>
        </>)}

        {/* Stat cards */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:16 }}>
          {[
            { e:"✅", v:`${don}/${tot}`, l:"Items Complete", s:`${ovPct}% overall`, c:th.text, bg:th.card },
            { e:"💶", v:gc>0?fmt(gc):"—", l:"Total Budget", s:sc>0?`${fmt(sc)} acquired`:"No costs yet", c:"#5b8dd9", bg:th.card },
            { e:"🪑", v:`${fD}/${fT}`, l:"Furniture Done", s:`${fPct}%`, c:"#b8860b", bg:th.card },
            { e:"🔨", v:`${wD}/${wT}`, l:"Tasks Done", s:`${wPct}%`, c:th.green, bg:th.card },
          ].map((x,i)=>(
            <div key={i} style={{ background:x.bg, border:`1.5px solid ${th.border}`, borderRadius:14, padding:"16px" }}>
              <div style={{ fontSize:22, marginBottom:6 }}>{x.e}</div>
              <div style={{ fontSize:22, fontWeight:"bold", color:x.c, lineHeight:1, marginBottom:3 }}>{x.v}</div>
              <div style={{ fontSize:12, color:th.text }}>{x.l}</div>
              <div style={{ fontSize:11, color:th.sub }}>{x.s}</div>
            </div>
          ))}
        </div>

        {/* Progress rings */}
        <div style={{ ...card, padding:"18px 16px", marginBottom:16 }}>
          <div style={{ fontSize:12, fontWeight:"bold", letterSpacing:1, textTransform:"uppercase", color:th.sub, marginBottom:16 }}>Overall Progress</div>
          <div style={{ display:"flex", justifyContent:"space-around" }}>
            <Ring pct={ovPct} color={th.text} label="Overall" sub={`${don}/${tot}`} th={th} />
            <Ring pct={fPct} color={th.accent} label="Furniture" sub={`${fD}/${fT}`} th={th} />
            <Ring pct={wPct} color={th.green} label="Works" sub={`${wD}/${wT}`} th={th} />
          </div>
        </div>

        {/* Room table */}
        <div style={{ ...card, padding:"18px 16px", marginBottom:16 }}>
          <div style={{ fontSize:12, fontWeight:"bold", letterSpacing:1, textTransform:"uppercase", color:th.sub, marginBottom:14 }}>Room Breakdown</div>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {all.map(x=>{
              const t=x.fT+x.wT, d=x.fD+x.wD, p=t>0?Math.round((d/t)*100):0;
              return (
                <div key={x.r.id} onClick={()=>onGoToRoom(x.r.id)} style={{ padding:"12px 14px", background:th.pillBg, border:`1px solid ${th.border}`, borderRadius:12, cursor:"pointer", WebkitTapHighlightColor:"transparent" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:t>0?8:0 }}>
                    <span style={{ fontSize:14, color:th.text }}>{x.r.emoji} {x.r.name}</span>
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      {x.cost>0 && <span style={{ fontSize:12, color:"#b8860b", fontWeight:"bold" }}>{fmt(x.cost)}</span>}
                      <span style={{ fontSize:12, color:p===100?th.green:th.sub, fontWeight:"bold" }}>{t>0?`${p}%`:"—"}</span>
                      <span style={{ fontSize:16, color:th.muted }}>›</span>
                    </div>
                  </div>
                  {t>0 && <div style={{ height:6, background:th.border, borderRadius:3 }}><div style={{ height:"100%", width:`${p}%`, background:p===100?th.green:th.accent, borderRadius:3, transition:"width 0.4s" }}/></div>}
                  {t===0 && <div style={{ fontSize:12, color:th.muted }}>No items added yet</div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Budget chart */}
        {gc>0 && (
          <div style={{ ...card, padding:"18px 16px", marginBottom:16 }}>
            <div style={{ fontSize:12, fontWeight:"bold", letterSpacing:1, textTransform:"uppercase", color:th.sub, marginBottom:14 }}>Budget by Room</div>
            <div style={{ display:"flex", alignItems:"flex-end", gap:6, height:110 }}>
              {all.map((x,i)=>(
                <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                  {x.cost>0 && <div style={{ fontSize:9, color:th.sub, textAlign:"center" }}>€{Math.round(x.cost)}</div>}
                  <div style={{ width:"100%", background:th.pillBg, borderRadius:"3px 3px 0 0", height:80, display:"flex", alignItems:"flex-end" }}>
                    <div style={{ width:"100%", background:th.accent, borderRadius:"3px 3px 0 0", height:`${(x.cost/maxCost)*100}%`, minHeight:x.cost>0?3:0, transition:"height 0.5s" }}/>
                  </div>
                  <div style={{ fontSize:14, textAlign:"center" }}>{x.r.emoji}</div>
                </div>
              ))}
            </div>
            <div style={{ display:"flex", justifyContent:"flex-end", gap:20, borderTop:`1px solid ${th.border}`, paddingTop:14, marginTop:10 }}>
              <div style={{ textAlign:"right" }}><div style={{ fontSize:11, color:th.sub, textTransform:"uppercase", letterSpacing:1, marginBottom:2 }}>Total</div><div style={{ fontSize:18, fontWeight:"bold", color:th.text }}>{fmt(gc)}</div></div>
              {sc>0 && <div style={{ textAlign:"right" }}><div style={{ fontSize:11, color:th.sub, textTransform:"uppercase", letterSpacing:1, marginBottom:2 }}>Acquired</div><div style={{ fontSize:18, fontWeight:"bold", color:th.green }}>{fmt(sc)}</div></div>}
              {gc-sc>0 && <div style={{ textAlign:"right" }}><div style={{ fontSize:11, color:th.sub, textTransform:"uppercase", letterSpacing:1, marginBottom:2 }}>Needed</div><div style={{ fontSize:18, fontWeight:"bold", color:th.red }}>{fmt(gc-sc)}</div></div>}
            </div>
          </div>
        )}

        {/* Attention + Leading */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <div style={{ ...card, padding:"16px" }}>
            <div style={{ fontSize:12, fontWeight:"bold", letterSpacing:1, textTransform:"uppercase", color:th.sub, marginBottom:12 }}>🔴 Needs Work</div>
            {attention.length===0?<div style={{ color:th.green, fontSize:13 }}>🎉 All done!</div>
            :attention.map(x=>(
              <div key={x.r.id} onClick={()=>onGoToRoom(x.r.id)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"7px 0", borderBottom:`1px solid ${th.border}`, cursor:"pointer", WebkitTapHighlightColor:"transparent" }}>
                <span style={{ fontSize:13, color:th.text }}>{x.r.emoji} {x.r.name}</span>
                <span style={{ background:"rgba(192,64,64,0.15)", color:th.red, borderRadius:6, padding:"2px 7px", fontSize:11 }}>{x.rem}</span>
              </div>
            ))}
          </div>
          <div style={{ ...card, padding:"16px" }}>
            <div style={{ fontSize:12, fontWeight:"bold", letterSpacing:1, textTransform:"uppercase", color:th.sub, marginBottom:12 }}>🟢 Leading</div>
            {furthest.length===0?<div style={{ color:th.sub, fontSize:13 }}>Nothing yet</div>
            :furthest.map(x=>(
              <div key={x.r.id} onClick={()=>onGoToRoom(x.r.id)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"7px 0", borderBottom:`1px solid ${th.border}`, cursor:"pointer", WebkitTapHighlightColor:"transparent" }}>
                <span style={{ fontSize:13, color:th.text }}>{x.r.emoji} {x.r.name}</span>
                <span style={{ background:"rgba(125,184,122,0.15)", color:th.green, borderRadius:6, padding:"2px 7px", fontSize:11 }}>{x.pct===100?"✓":`${x.pct}%`}</span>
              </div>
            ))}
          </div>
        </div>
      </>)}
    </div>
  );
}

// ─── Room List ──────────────────────────────────────────────────────────────
function RoomList({ rooms, items, onSelect, onAdd, th }) {
  function stats(id) {
    const f=items[id]?.furniture||[], w=items[id]?.works||[];
    const t=f.length+w.length, d=f.filter(i=>i.done).length+w.filter(i=>i.done).length;
    const cost=f.reduce((s,i)=>s+parseCost(i.cost),0);
    const acquired=f.filter(i=>i.done).reduce((s,i)=>s+parseCost(i.cost),0);
    return { t, d, cost, acquired, remaining:cost-acquired, pct:t>0?Math.round((d/t)*100):null };
  }
  const allStats=rooms.map(r=>({r,...stats(r.id)}));
  const totalBudget=allStats.reduce((s,x)=>s+x.cost,0);
  const totalRemaining=allStats.reduce((s,x)=>s+x.remaining,0);

  return (
    <div style={{ padding:"20px 16px 100px", maxWidth:600, margin:"0 auto" }}>
      <h2 style={{ margin:"0 0 14px", fontSize:22, fontWeight:"normal", color:th.text }}>🏠 Rooms</h2>
      {totalBudget>0 && (
        <div style={{ background:totalRemaining>0?"#2c2416":th.card, border:`1.5px solid ${totalRemaining>0?"#2c2416":th.green}`, borderRadius:14, padding:"14px 18px", marginBottom:16, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={{ fontSize:11, letterSpacing:2, textTransform:"uppercase", color:totalRemaining>0?"rgba(255,255,255,0.55)":th.green, marginBottom:4 }}>Still to Buy</div>
            <div style={{ fontSize:26, fontWeight:"bold", color:totalRemaining>0?"#f5f0eb":th.green }}>{fmt(totalRemaining)}</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:11, color:totalRemaining>0?"rgba(255,255,255,0.45)":th.green, marginBottom:2 }}>Total budget</div>
            <div style={{ fontSize:15, color:totalRemaining>0?"rgba(255,255,255,0.7)":th.green }}>{fmt(totalBudget)}</div>
          </div>
        </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        {rooms.map(r=>{
          const s=stats(r.id);
          const allAcquired=s.cost>0&&s.remaining<=0;
          return (
            <div key={r.id} onClick={()=>onSelect(r.id)} style={{ background:th.card, border:`1.5px solid ${th.border}`, borderRadius:14, padding:"16px 18px", cursor:"pointer", boxShadow:"0 2px 8px rgba(0,0,0,0.04)", WebkitTapHighlightColor:"transparent", display:"flex", alignItems:"center", gap:14 }}>
              <div style={{ fontSize:28, flexShrink:0 }}>{r.emoji}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:16, marginBottom:6, color:th.text }}>{r.name}</div>
                {s.t>0?(<>
                  <div style={{ height:5, background:th.pillBg, borderRadius:3, marginBottom:6 }}><div style={{ height:"100%", width:`${s.pct}%`, background:s.pct===100?th.green:th.accent, borderRadius:3, transition:"width 0.4s" }}/></div>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <span style={{ fontSize:12, color:th.sub }}>{s.d}/{s.t} items · {s.pct}%</span>
                    {s.cost>0&&<span style={{ fontSize:12, fontWeight:"bold", color:allAcquired?th.green:th.red, background:allAcquired?"rgba(125,184,122,0.15)":"rgba(192,64,64,0.1)", border:`1px solid ${allAcquired?th.green:th.red}`, borderRadius:6, padding:"2px 8px" }}>{allAcquired?"✓ All acquired":`${fmt(s.remaining)} left`}</span>}
                  </div>
                </>):<div style={{ fontSize:12, color:th.muted }}>No items yet — tap to add</div>}
              </div>
              <div style={{ fontSize:20, color:th.muted, flexShrink:0 }}>›</div>
            </div>
          );
        })}
        <button onClick={onAdd} style={{ padding:"16px", background:"transparent", border:`1.5px dashed ${th.muted}`, borderRadius:14, cursor:"pointer", color:th.sub, fontFamily:"'Georgia', serif", fontSize:15, WebkitTapHighlightColor:"transparent" }}>+ Add New Room</button>
      </div>
    </div>
  );
}

// ─── Shopping List ──────────────────────────────────────────────────────────
function ShoppingList({ rooms, items, setItems, th }) {
  const [groupBy, setGroupBy] = useState("room"); // "room" | "store"

  const allPending = rooms.flatMap(r =>
    (items[r.id]?.furniture||[])
      .filter(i=>!i.done)
      .map(i=>({...i, roomId:r.id, roomName:r.name, roomEmoji:r.emoji}))
  );
  const totalCost = allPending.reduce((s,i)=>s+parseCost(i.cost),0);

  function toggle(roomId, itemId) {
    setItems(p=>({...p,[roomId]:{...p[roomId],furniture:p[roomId]?.furniture?.map(i=>i.id===itemId?{...i,done:!i.done}:i)}}));
  }

  // Build groups
  const groups = groupBy === "room"
    ? rooms
        .map(r => ({ key:r.id, label:`${r.emoji} ${r.name}`, items:allPending.filter(i=>i.roomId===r.id) }))
        .filter(g=>g.items.length)
    : (() => {
        const storeMap = {};
        allPending.forEach(i => {
          const s = i.store?.trim() || "No store assigned";
          if (!storeMap[s]) storeMap[s] = [];
          storeMap[s].push(i);
        });
        // Sort: named stores first alphabetically, then unassigned last
        return Object.entries(storeMap)
          .sort(([a],[b]) => {
            if (a==="No store assigned") return 1;
            if (b==="No store assigned") return -1;
            return a.localeCompare(b);
          })
          .map(([store, items]) => ({ key:store, label: store==="No store assigned" ? "🏪 No store assigned" : `🏪 ${store}`, items }));
      })();

  const ItemRow = ({ item }) => (
    <div style={{ background:th.card, border:`1.5px solid ${th.border}`, borderRadius:12, padding:"13px 14px", display:"flex", alignItems:"flex-start", gap:12 }}>
      <button onClick={()=>toggle(item.roomId,item.id)} style={{ width:28, height:28, borderRadius:"50%", flexShrink:0, marginTop:1, border:`2.5px solid ${th.muted}`, background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontSize:14, WebkitTapHighlightColor:"transparent" }}/>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:15, color:th.text, lineHeight:1.4, marginBottom:5 }}>{item.text}</div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:6, alignItems:"center" }}>
          {groupBy==="store" && <span style={{ fontSize:11, color:th.sub, background:th.pillBg, borderRadius:6, padding:"2px 7px" }}>{item.roomEmoji} {item.roomName}</span>}
          {groupBy==="room" && item.store && <span style={{ fontSize:12, color:"#7a9ecf", background:"rgba(91,141,217,0.1)", border:"1px solid rgba(91,141,217,0.3)", borderRadius:6, padding:"2px 8px" }}>🏪 {item.store}</span>}
          {item.cost&&!isNaN(parseFloat(item.cost))&&<span style={{ background:"rgba(212,168,67,0.15)", border:`1px solid ${th.accent}`, borderRadius:6, padding:"2px 8px", fontSize:12, color:th.accent, fontWeight:"bold" }}>{fmt(parseCost(item.cost))}</span>}
          {item.url&&<a href={http(item.url)} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()} style={{ color:"#5b8dd9", fontSize:12, textDecoration:"none" }}>🔗 Link</a>}
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ padding:"20px 16px 100px", maxWidth:600, margin:"0 auto" }}>
      <div style={{ marginBottom:16 }}>
        <h2 style={{ margin:"0 0 3px", fontSize:22, fontWeight:"normal", color:th.text }}>🛒 Shopping List</h2>
        <div style={{ fontSize:13, color:th.sub }}>All furniture still to buy, across every room</div>
      </div>

      {allPending.length===0?(
        <div style={{ textAlign:"center", padding:"60px 20px", color:th.sub, border:`1.5px dashed ${th.border}`, borderRadius:16 }}>
          <div style={{ fontSize:48, marginBottom:12 }}>🎉</div>
          <div style={{ fontSize:16, color:th.text, marginBottom:6 }}>All furniture acquired!</div>
          <div style={{ fontSize:13 }}>Nothing left on the shopping list.</div>
        </div>
      ):(<>
        {/* Total + group toggle */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", background:th.card, border:`1.5px solid ${th.border}`, borderRadius:14, padding:"12px 16px", marginBottom:16 }}>
          <div>
            <div style={{ fontSize:11, color:th.sub, textTransform:"uppercase", letterSpacing:1, marginBottom:2 }}>Still to spend</div>
            <div style={{ fontSize:20, fontWeight:"bold", color:th.accent }}>{totalCost>0?fmt(totalCost):"—"}</div>
          </div>
          <div style={{ display:"flex", background:th.pillBg, borderRadius:10, padding:3, gap:3 }}>
            {[{id:"room",label:"By Room"},{id:"store",label:"By Store"}].map(opt=>(
              <button key={opt.id} onClick={()=>setGroupBy(opt.id)} style={{ padding:"7px 12px", borderRadius:8, border:"none", cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:groupBy===opt.id?"bold":"normal", background:groupBy===opt.id?th.card:"transparent", color:groupBy===opt.id?th.text:th.sub, boxShadow:groupBy===opt.id?"0 1px 4px rgba(0,0,0,0.1)":"none", WebkitTapHighlightColor:"transparent", transition:"all 0.15s" }}>
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {groups.map(g=>{
          const groupTotal=g.items.reduce((s,i)=>s+parseCost(i.cost),0);
          return (
            <div key={g.key} style={{ marginBottom:20 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                <div style={{ fontSize:14, fontWeight:"bold", color:th.sub, letterSpacing:0.3 }}>{g.label}</div>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  {groupTotal>0&&<div style={{ fontSize:12, color:"#b8860b" }}>{fmt(groupTotal)}</div>}
                  <span style={{ fontSize:11, color:th.muted }}>{g.items.length} item{g.items.length!==1?"s":""}</span>
                </div>
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {g.items.map(item=><ItemRow key={item.id} item={item}/>)}
              </div>
            </div>
          );
        })}
      </>)}
    </div>
  );
}


// ─── Add Room Sheet ─────────────────────────────────────────────────────────
function AddRoomSheet({ onSave, onClose, th }) {
  const [name,setName]=useState("");
  const [emoji,setEmoji]=useState("🏠");
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:100, display:"flex", alignItems:"flex-end" }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{ background:th.card, borderRadius:"20px 20px 0 0", padding:"24px 20px 40px", width:"100%", boxSizing:"border-box" }}>
        <div style={{ width:40, height:4, background:th.border, borderRadius:2, margin:"0 auto 20px" }}/>
        <h3 style={{ margin:"0 0 18px", fontWeight:"normal", fontSize:18, color:th.text }}>Add a Room</h3>
        <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:18 }}>
          {EMOJIS.map(e=><button key={e} onClick={()=>setEmoji(e)} style={{ fontSize:22, padding:6, background:emoji===e?th.accent:"transparent", border:`1.5px solid ${emoji===e?th.accent:th.border}`, borderRadius:10, cursor:"pointer", WebkitTapHighlightColor:"transparent" }}>{e}</button>)}
        </div>
        <input placeholder="Room name…" value={name} onChange={e=>setName(e.target.value)} autoFocus style={{ padding:"13px 14px", border:`1.5px solid ${th.inputBorder}`, borderRadius:10, background:th.inputBg, fontFamily:"'Georgia',serif", fontSize:16, outline:"none", boxSizing:"border-box", color:th.text, width:"100%", marginBottom:14 }}/>
        <div style={{ display:"flex", gap:10 }}>
          <button onClick={onClose} style={{ flex:1, padding:"13px", background:"transparent", color:th.text, border:`1.5px solid ${th.border}`, borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:15, WebkitTapHighlightColor:"transparent" }}>Cancel</button>
          <button onClick={()=>name.trim()&&onSave(name.trim(),emoji)} style={{ flex:2, padding:"13px", background:th.text, color:th.bg, border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:15, WebkitTapHighlightColor:"transparent" }}>Add Room</button>
        </div>
      </div>
    </div>
  );
}

// ─── Room Detail ────────────────────────────────────────────────────────────
function RoomDetail({ room, items, setItems, rooms, setRooms, onBack, th }) {
  const [cat,setCat]=useState("furniture");
  const [showAdd,setShowAdd]=useState(false);
  const [newText,setNewText]=useState("");
  const [newCost,setNewCost]=useState("");
  const [newUrl,setNewUrl]=useState("");
  const [newStore,setNewStore]=useState("");
  const [editId,setEditId]=useState(null);
  const [editText,setEditText]=useState("");
  const [editCost,setEditCost]=useState("");
  const [editUrl,setEditUrl]=useState("");
  const [editStore,setEditStore]=useState("");
  const [editingName,setEditingName]=useState(false);
  const [roomName,setRoomName]=useState(room.name);
  const [showDeleteRoom,setShowDeleteRoom]=useState(false);
  const textRef=useRef(null);

  const list=items[room.id]?.[cat]||[];
  const pending=list.filter(i=>!i.done);
  const done=list.filter(i=>i.done);

  useEffect(()=>{if(showAdd&&textRef.current)setTimeout(()=>textRef.current?.focus(),100);},[showAdd]);

  function addItem(){const t=newText.trim();if(!t)return;const entry={id:genId(),text:t,done:false,cost:newCost.trim()||"",url:newUrl.trim()||"",store:newStore.trim()||""};setItems(p=>({...p,[room.id]:{...p[room.id],[cat]:[...(p[room.id]?.[cat]||[]),entry]}}));setNewText("");setNewCost("");setNewUrl("");setNewStore("");setShowAdd(false);}
  function toggle(id){setItems(p=>({...p,[room.id]:{...p[room.id],[cat]:p[room.id]?.[cat]?.map(i=>i.id===id?{...i,done:!i.done}:i)}}));}
  function del(id){setItems(p=>({...p,[room.id]:{...p[room.id],[cat]:p[room.id]?.[cat]?.filter(i=>i.id!==id)}}));}
  function startEdit(item){setEditId(item.id);setEditText(item.text);setEditCost(item.cost||"");setEditUrl(item.url||"");setEditStore(item.store||"");}
  function saveEdit(){const t=editText.trim();if(!t)return;setItems(p=>({...p,[room.id]:{...p[room.id],[cat]:p[room.id]?.[cat]?.map(i=>i.id===editId?{...i,text:t,cost:editCost.trim(),url:editUrl.trim(),store:editStore.trim()}:i)}}));setEditId(null);}
  function saveRoomName(){const n=roomName.trim();if(!n)return;setRooms(p=>p.map(r=>r.id===room.id?{...r,name:n}:r));setEditingName(false);}
  function deleteRoom(){setRooms(p=>p.filter(r=>r.id!==room.id));setItems(p=>{const n={...p};delete n[room.id];return n;});onBack();}
  function clearDone(){setItems(p=>({...p,[room.id]:{...p[room.id],[cat]:p[room.id]?.[cat]?.filter(i=>!i.done)}}));}

  const roomCost=(items[room.id]?.furniture||[]).reduce((s,i)=>s+parseCost(i.cost),0);

  const inp = { padding:"13px 14px", border:`1.5px solid ${th.inputBorder}`, borderRadius:10, background:th.inputBg, fontFamily:"'Georgia',serif", fontSize:16, outline:"none", boxSizing:"border-box", color:th.text, WebkitAppearance:"none", appearance:"none" };

  const ItemCard=({item})=>(
    <div style={{ background:item.done?th.pillBg:th.card, border:`1.5px solid ${th.border}`, borderRadius:12, marginBottom:8, overflow:"hidden", opacity:item.done?0.8:1, transition:"all 0.2s" }}>
      {editId===item.id?(
        <div style={{ padding:"14px" }}>
          <input value={editText} onChange={e=>setEditText(e.target.value)} autoFocus style={{ ...inp, width:"100%", marginBottom:cat==="furniture"?10:14 }}/>
          {cat==="furniture"&&(<>
            <div style={{ position:"relative", marginBottom:10 }}><span style={{ position:"absolute", left:14, top:"50%", transform:"translateY(-50%)", color:th.sub, fontSize:16 }}>€</span><input value={editCost} onChange={e=>setEditCost(e.target.value)} type="number" min="0" step="0.01" placeholder="Cost" style={{ ...inp, width:"100%", paddingLeft:30 }}/></div>
            <input value={editUrl} onChange={e=>setEditUrl(e.target.value)} placeholder="🔗 Link (optional)" style={{ ...inp, width:"100%", marginBottom:10 }}/>
            <input value={editStore} onChange={e=>setEditStore(e.target.value)} placeholder="🏪 Store / Supplier (optional)" style={{ ...inp, width:"100%", marginBottom:10 }}/>
          </>)}
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={()=>setEditId(null)} style={{ flex:1, padding:"11px", background:"transparent", border:`1px solid ${th.border}`, borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:13, color:th.text }}>Cancel</button>
            <button onClick={saveEdit} style={{ flex:2, padding:"11px", background:th.text, color:th.bg, border:"none", borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:13 }}>Save</button>
          </div>
        </div>
      ):(
        <div style={{ padding:"14px", display:"flex", alignItems:"flex-start", gap:12 }}>
          <button onClick={()=>toggle(item.id)} style={{ width:28, height:28, borderRadius:"50%", flexShrink:0, marginTop:1, border:`2.5px solid ${item.done?th.green:th.muted}`, background:item.done?th.green:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontSize:14, WebkitTapHighlightColor:"transparent" }}>{item.done?"✓":""}</button>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:16, textDecoration:item.done?"line-through":"none", color:item.done?th.sub:th.text, marginBottom:(item.cost||item.url)?6:0, lineHeight:1.4 }}>{item.text}</div>
            {(item.cost||item.url)&&(
              <div style={{ display:"flex", flexWrap:"wrap", gap:8, alignItems:"center" }}>
                {item.cost&&!isNaN(parseFloat(item.cost))&&<span style={{ background:"rgba(212,168,67,0.15)", border:`1px solid ${th.accent}`, borderRadius:6, padding:"3px 10px", fontSize:13, color:th.accent, fontWeight:"bold" }}>{fmt(parseCost(item.cost))}</span>}
                {item.url&&<a href={http(item.url)} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()} style={{ color:"#5b8dd9", fontSize:13, textDecoration:"none" }}>🔗 View link</a>}
                {item.store&&<span style={{ fontSize:12, color:"#7a9ecf", background:"rgba(91,141,217,0.1)", border:"1px solid rgba(91,141,217,0.3)", borderRadius:6, padding:"2px 8px" }}>🏪 {item.store}</span>}
              </div>
            )}
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8, flexShrink:0 }}>
            <button onClick={()=>startEdit(item)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:18, padding:"2px 4px", WebkitTapHighlightColor:"transparent" }}>✏️</button>
            <button onClick={()=>del(item.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:20, color:th.muted, padding:"2px 4px", lineHeight:1, WebkitTapHighlightColor:"transparent" }}>×</button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%" }}>
      <div style={{ background:th.headerBg, color:"#f5f0eb", padding:"16px 16px 0", flexShrink:0 }}>
        <button onClick={onBack} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.7)", fontSize:15, cursor:"pointer", padding:"0 0 12px", fontFamily:"inherit", WebkitTapHighlightColor:"transparent" }}>‹ All Rooms</button>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
          {editingName?(<input value={roomName} onChange={e=>setRoomName(e.target.value)} onBlur={saveRoomName} onKeyDown={e=>{if(e.key==="Enter")saveRoomName();}} autoFocus style={{ background:"transparent", border:"none", borderBottom:"1px solid rgba(255,255,255,0.4)", color:"#f5f0eb", fontSize:20, fontFamily:"inherit", outline:"none", flex:1, marginRight:12 }}/>)
          :(<h2 style={{ margin:0, fontSize:20, fontWeight:"normal", flex:1, color:"#f5f0eb" }} onClick={()=>setEditingName(true)}>{room.emoji} {rooms.find(r=>r.id===room.id)?.name||room.name}</h2>)}
          <div style={{ display:"flex", gap:8 }}>
            {!editingName&&<button onClick={()=>setEditingName(true)} style={{ background:"none", border:"none", cursor:"pointer", color:"rgba(255,255,255,0.6)", fontSize:16, WebkitTapHighlightColor:"transparent" }}>✏️</button>}
            {rooms.length>1&&<button onClick={()=>setShowDeleteRoom(true)} style={{ background:"none", border:"none", cursor:"pointer", color:"rgba(255,255,255,0.5)", fontSize:16, WebkitTapHighlightColor:"transparent" }}>🗑️</button>}
          </div>
        </div>
        <div style={{ display:"flex" }}>
          {CATEGORIES.map(c=>{
            const prog=(()=>{const l=items[room.id]?.[c.id]||[];return l.length?Math.round((l.filter(i=>i.done).length/l.length)*100):null;})();
            return (<button key={c.id} onClick={()=>{setCat(c.id);setShowAdd(false);}} style={{ flex:1, padding:"11px 8px", border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit", fontSize:14, color:cat===c.id?"#f5f0eb":"rgba(255,255,255,0.5)", borderBottom:cat===c.id?"2px solid #d4a843":"2px solid transparent", display:"flex", alignItems:"center", justifyContent:"center", gap:6, WebkitTapHighlightColor:"transparent" }}>
              {c.icon} {c.label}
              {prog!==null&&<span style={{ background:prog===100?th.green:"rgba(255,255,255,0.15)", borderRadius:8, padding:"1px 7px", fontSize:11, color:"white" }}>{prog}%</span>}
            </button>);
          })}
        </div>
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:"16px 16px 120px", background:th.bg }}>
        {cat==="furniture"&&roomCost>0&&(<div style={{ background:"rgba(212,168,67,0.1)", border:`1.5px solid ${th.accent}`, borderRadius:10, padding:"10px 14px", marginBottom:14, fontSize:14 }}><span style={{ opacity:0.7, color:th.text }}>Room total: </span><strong style={{ color:th.accent }}>{fmt(roomCost)}</strong></div>)}
        {pending.length>0&&pending.map(item=><ItemCard key={item.id} item={item}/>)}
        {done.length>0&&(<>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", margin:"16px 0 10px", paddingTop:pending.length>0?8:0, borderTop:pending.length>0?`1px solid ${th.border}`:"none" }}>
            <div style={{ fontSize:12, color:th.sub, letterSpacing:1, textTransform:"uppercase" }}>Completed ({done.length})</div>
            <button onClick={clearDone} style={{ background:"none", border:"none", cursor:"pointer", color:th.muted, fontFamily:"inherit", fontSize:12, textDecoration:"underline", textUnderlineOffset:3, WebkitTapHighlightColor:"transparent" }}>Clear all</button>
          </div>
          {done.map(item=><ItemCard key={item.id} item={item}/>)}
        </>)}
        {list.length===0&&(<div style={{ textAlign:"center", padding:"50px 20px", color:th.muted, border:`1.5px dashed ${th.border}`, borderRadius:12 }}><div style={{ fontSize:36, marginBottom:10 }}>{cat==="furniture"?"🪑":"🔨"}</div><div style={{ fontSize:15, color:th.sub }}>No {cat==="furniture"?"furniture":"tasks"} yet.</div><div style={{ fontSize:13, marginTop:4 }}>Tap + below to add one.</div></div>)}
      </div>

      {showAdd&&(
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", zIndex:50, display:"flex", alignItems:"flex-end" }} onClick={()=>setShowAdd(false)}>
          <div onClick={e=>e.stopPropagation()} style={{ background:th.card, borderRadius:"20px 20px 0 0", padding:"20px 16px 40px", width:"100%", boxSizing:"border-box" }}>
            <div style={{ width:40, height:4, background:th.border, borderRadius:2, margin:"0 auto 18px" }}/>
            <h3 style={{ margin:"0 0 16px", fontWeight:"normal", fontSize:17, color:th.text }}>Add {cat==="furniture"?"Furniture":"Task"}</h3>
            <input ref={textRef} placeholder={cat==="furniture"?"e.g. Sofa, Lamp, Coffee table…":"e.g. Paint walls, Fix skirting…"} value={newText} onChange={e=>setNewText(e.target.value)} style={{ ...inp, width:"100%", marginBottom:cat==="furniture"?12:14 }}/>
            {cat==="furniture"&&(<>
              <div style={{ position:"relative", marginBottom:12 }}><span style={{ position:"absolute", left:14, top:"50%", transform:"translateY(-50%)", color:th.sub, fontSize:16 }}>€</span><input placeholder="Cost (optional)" value={newCost} onChange={e=>setNewCost(e.target.value)} type="number" min="0" step="0.01" style={{ ...inp, width:"100%", paddingLeft:30 }}/></div>
              <input placeholder="🔗 Link / URL (optional)" value={newUrl} onChange={e=>setNewUrl(e.target.value)} style={{ ...inp, width:"100%", marginBottom:12 }}/>
              <input placeholder="🏪 Store / Supplier (optional)" value={newStore} onChange={e=>setNewStore(e.target.value)} style={{ ...inp, width:"100%", marginBottom:14 }}/>
            </>)}
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={()=>setShowAdd(false)} style={{ flex:1, padding:"13px", background:"transparent", color:th.text, border:`1.5px solid ${th.border}`, borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:15, WebkitTapHighlightColor:"transparent" }}>Cancel</button>
              <button onClick={addItem} style={{ flex:2, padding:"13px", background:th.text, color:th.bg, border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:15, WebkitTapHighlightColor:"transparent" }}>Add Item</button>
            </div>
          </div>
        </div>
      )}

      {showDeleteRoom&&(
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:100, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }} onClick={()=>setShowDeleteRoom(false)}>
          <div onClick={e=>e.stopPropagation()} style={{ background:th.card, borderRadius:16, padding:"24px 20px", width:"100%", maxWidth:320 }}>
            <h3 style={{ margin:"0 0 10px", fontWeight:"normal", color:th.text }}>Delete {room.emoji} {room.name}?</h3>
            <p style={{ margin:"0 0 20px", fontSize:14, color:th.sub }}>This will remove the room and all its items. This cannot be undone.</p>
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={()=>setShowDeleteRoom(false)} style={{ flex:1, padding:"13px", background:"transparent", color:th.text, border:`1.5px solid ${th.border}`, borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:15 }}>Cancel</button>
              <button onClick={deleteRoom} style={{ flex:1, padding:"13px", background:"#c04040", color:"white", border:"none", borderRadius:10, cursor:"pointer", fontFamily:"inherit", fontSize:15 }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      <button onClick={()=>setShowAdd(true)} style={{ position:"fixed", bottom:86, right:20, width:56, height:56, borderRadius:"50%", background:th.text, color:th.bg, border:"none", fontSize:26, cursor:"pointer", boxShadow:"0 4px 16px rgba(0,0,0,0.3)", display:"flex", alignItems:"center", justifyContent:"center", WebkitTapHighlightColor:"transparent", zIndex:40 }}>+</button>
    </div>
  );
}

// ─── App ───────────────────────────────────────────────────────────────────
export default function App() {
  const [rooms,setRooms]=useState(DEFAULT_ROOMS);
  const [items,setItems]=useState({});
  const [tab,setTab]=useState("dashboard");
  const [selectedRoom,setSelectedRoom]=useState(null);
  const [showAddRoom,setShowAddRoom]=useState(false);
  const [synced,setSynced]=useState(false);
  const [online,setOnline]=useState(true);
  const [darkMode,setDarkMode]=useState(()=>{try{return localStorage.getItem("hp-dark")==="1";}catch{return false;}});
  const isRemoteUpdate=useRef(false);

  const th=makeTheme(darkMode);

  useEffect(()=>{try{localStorage.setItem("hp-dark",darkMode?"1":"0");}catch{};},[darkMode]);

  useEffect(()=>{
    const unsub=onSnapshot(DATA_DOC,(snap)=>{
      if(snap.exists()){
        const data=snap.data();
        isRemoteUpdate.current=true;
        if(data.rooms)setRooms(data.rooms);
        if(data.items)setItems(data.items);
        setOnline(true);
      }
      setSynced(true);
    },()=>{setOnline(false);setSynced(true);});
    return unsub;
  },[]);

  useEffect(()=>{
    if(!synced)return;
    if(isRemoteUpdate.current){isRemoteUpdate.current=false;return;}
    setDoc(DATA_DOC,{rooms,items}).catch(()=>setOnline(false));
  },[rooms,items]);

  function addRoom(name,emoji){const id=genId();setRooms(p=>[...p,{id,name,emoji}]);setShowAddRoom(false);setSelectedRoom({id,name,emoji});setTab("rooms");}
  function goToRoom(id){const r=rooms.find(x=>x.id===id);if(r){setSelectedRoom(r);setTab("rooms");}}

  const totalDone=Object.values(items).flatMap(r=>Object.values(r)).flat().filter(i=>i.done).length;
  const totalAll=Object.values(items).flatMap(r=>Object.values(r)).flat().length;
  const grandTotal=rooms.reduce((s,r)=>s+(items[r.id]?.furniture||[]).reduce((a,i)=>a+parseCost(i.cost),0),0);

  const TABS=[
    {id:"dashboard",icon:"📊",label:"Dashboard"},
    {id:"rooms",icon:"🏠",label:"Rooms"},
    {id:"shopping",icon:"🛒",label:"Shopping"},
  ];

  if(!synced) return (
    <div style={{ height:"100dvh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background:th.bg, fontFamily:"Georgia,serif", color:th.text, gap:16 }}>
      <div style={{ fontSize:48 }}>🏡</div>
      <div style={{ fontSize:18 }}>Loading your home planner…</div>
      <div style={{ fontSize:13, color:th.sub }}>Connecting to shared data</div>
    </div>
  );

  return (
    <div style={{ height:"100dvh", background:th.bg, fontFamily:"'Georgia',serif", color:th.text, display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {/* Header */}
      <header style={{ background:th.headerBg, color:"#f5f0eb", padding:"14px 16px 12px", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"space-between", paddingTop:"max(14px, env(safe-area-inset-top))" }}>
        <div>
          <div style={{ fontSize:10, letterSpacing:3, textTransform:"uppercase", opacity:0.5, marginBottom:2 }}>Our New Home</div>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <div style={{ fontSize:18, letterSpacing:0.5 }}>🏡 Home Planner</div>
            <div title={online?"Synced":"Offline"} style={{ width:8, height:8, borderRadius:"50%", background:online?"#7db87a":"#e8a040", flexShrink:0 }}/>
          </div>
        </div>
        <div style={{ display:"flex", gap:14, alignItems:"center" }}>
          {totalAll>0&&<div style={{ textAlign:"right" }}>
            <div style={{ fontSize:16, fontWeight:"bold", color:"#d4a843" }}>{totalDone}/{totalAll}</div>
            <div style={{ fontSize:9, opacity:0.5, letterSpacing:2, textTransform:"uppercase" }}>Done</div>
          </div>}
          {grandTotal>0&&<div style={{ textAlign:"right" }}>
            <div style={{ fontSize:16, fontWeight:"bold", color:"#7db87a" }}>{fmt(grandTotal)}</div>
            <div style={{ fontSize:9, opacity:0.5, letterSpacing:2, textTransform:"uppercase" }}>Budget</div>
          </div>}
          {/* Dark mode toggle */}
          <button onClick={()=>setDarkMode(d=>!d)} style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)", borderRadius:20, padding:"6px 10px", cursor:"pointer", fontSize:16, WebkitTapHighlightColor:"transparent", color:"#f5f0eb" }}>
            {darkMode?"☀️":"🌙"}
          </button>
        </div>
      </header>

      {/* Content */}
      <div style={{ flex:1, overflow:"hidden", display:"flex", flexDirection:"column" }}>
        {tab==="dashboard"&&<div style={{ flex:1, overflowY:"auto" }}><Dashboard rooms={rooms} items={items} onGoToRoom={goToRoom} th={th}/></div>}
        {tab==="rooms"&&!selectedRoom&&<div style={{ flex:1, overflowY:"auto" }}><RoomList rooms={rooms} items={items} onSelect={id=>setSelectedRoom(rooms.find(x=>x.id===id))} onAdd={()=>setShowAddRoom(true)} th={th}/></div>}
        {tab==="rooms"&&selectedRoom&&<RoomDetail room={selectedRoom} rooms={rooms} setRooms={setRooms} items={items} setItems={setItems} onBack={()=>setSelectedRoom(null)} th={th}/>}
        {tab==="shopping"&&<div style={{ flex:1, overflowY:"auto" }}><ShoppingList rooms={rooms} items={items} setItems={setItems} th={th}/></div>}
      </div>

      {/* Bottom nav — hide when inside a room */}
      {!(tab==="rooms"&&selectedRoom)&&(
        <nav style={{ background:th.navBg, borderTop:`1px solid ${th.navBorder}`, display:"flex", flexShrink:0, paddingBottom:"max(10px, env(safe-area-inset-bottom))", zIndex:30, boxShadow:"0 -2px 12px rgba(0,0,0,0.08)" }}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>{setTab(t.id);if(t.id==="rooms")setSelectedRoom(null);}} style={{ flex:1, padding:"10px 4px 6px", background:"transparent", border:"none", cursor:"pointer", fontFamily:"inherit", display:"flex", flexDirection:"column", alignItems:"center", gap:2, WebkitTapHighlightColor:"transparent" }}>
              <div style={{ fontSize:20 }}>{t.icon}</div>
              <div style={{ fontSize:10, color:tab===t.id?th.text:th.muted, fontWeight:tab===t.id?"bold":"normal" }}>{t.label}</div>
              {tab===t.id&&<div style={{ width:18, height:2, background:th.accent, borderRadius:1 }}/>}
            </button>
          ))}
        </nav>
      )}

      {showAddRoom&&<AddRoomSheet onSave={addRoom} onClose={()=>setShowAddRoom(false)} th={th}/>}
    </div>
  );
}
