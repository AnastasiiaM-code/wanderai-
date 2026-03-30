import { useState, useEffect, useRef } from "react";
import "./App.css";

const TRAVEL_STYLES = ["Cultural","Adventure","Relaxation","Food & Wine","Nature","City Break"];
const BUDGETS = ["Budget","Mid-range","Luxury"];
const MAPS_KEY = ""; // оставь пустым — карта откроется через ссылку

function uid(){ return Math.random().toString(36).slice(2,10) }
function getTrips(){ try{ return JSON.parse(localStorage.getItem('wai_trips')||'[]') }catch(e){ return [] } }
function saveTrips(t){ localStorage.setItem('wai_trips', JSON.stringify(t)) }
function fmtDates(s,e){
  if(!s&&!e) return 'Dates TBD';
  const o={month:'short',day:'numeric'};
  return (s?new Date(s).toLocaleDateString('en-US',o):'?')+' — '+(e?new Date(e).toLocaleDateString('en-US',o):'?');
}
function countDays(s,e){
  if(!s||!e) return 3;
  return Math.max(1,Math.round((new Date(e)-new Date(s))/86400000)+1);
}

// ── Edit Activity Modal ──────────────────────────────────────────
function EditActivityModal({ activity, onSave, onClose }){
  const [form, setForm] = useState({ name: activity.name, description: activity.description, time: activity.time||'' });
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  return (
    <div className="overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-title">Edit activity</div>
        <div className="modal-sub">Change name, description or time</div>
        <div className="form-group">
          <label className="form-label">Name</label>
          <input className="form-input" value={form.name} onChange={e=>set('name',e.target.value)}/>
        </div>
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea className="form-input" rows={3} value={form.description} onChange={e=>set('description',e.target.value)} style={{resize:'vertical'}}/>
        </div>
        <div className="form-group">
          <label className="form-label">Time</label>
          <input className="form-input" placeholder="e.g. 9:00 AM" value={form.time} onChange={e=>set('time',e.target.value)}/>
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-gold" onClick={()=>onSave(form)}>Save</button>
        </div>
      </div>
    </div>
  );
}

// ── Budget Modal ─────────────────────────────────────────────────
function BudgetModal({ trip, budget, onClose }){
  const total = Object.values(budget.categories||{}).reduce((s,v)=>s+v,0);
  return (
    <div className="overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-title">Budget estimate</div>
        <div className="modal-sub">{trip.destination} · {countDays(trip.startDate,trip.endDate)} days · {trip.budget}</div>
        <div className="budget-total">${total.toLocaleString()}<span>estimated total</span></div>
        <div className="budget-cats">
          {Object.entries(budget.categories||{}).map(([cat,amt])=>(
            <div key={cat} className="budget-row">
              <span className="budget-cat">{cat}</span>
              <div className="budget-bar-wrap">
                <div className="budget-bar-fill" style={{width:`${Math.round(amt/total*100)}%`}}/>
              </div>
              <span className="budget-amt">${amt.toLocaleString()}</span>
            </div>
          ))}
        </div>
        {budget.notes&&<div className="budget-notes">{budget.notes}</div>}
        <div className="modal-actions">
          <button className="btn btn-gold" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// ── Create Modal ─────────────────────────────────────────────────
function CreateModal({ onClose, onSave }){
  const [form, setForm] = useState({ destination:'', startDate:'', endDate:'', budget:'Mid-range', style:'Cultural', notes:'' });
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  return (
    <div className="overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div className="modal-title">Plan a new trip</div>
        <div className="modal-sub">Fill in the details — AI builds the itinerary</div>
        <div className="form-group">
          <label className="form-label">Destination *</label>
          <input className="form-input" placeholder="e.g. Tokyo, Japan" value={form.destination} onChange={e=>set('destination',e.target.value)}/>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">Start date</label><input type="date" className="form-input" value={form.startDate} onChange={e=>set('startDate',e.target.value)}/></div>
          <div className="form-group"><label className="form-label">End date</label><input type="date" className="form-input" value={form.endDate} onChange={e=>set('endDate',e.target.value)}/></div>
        </div>
        <div className="form-group">
          <label className="form-label">Budget</label>
          <div className="pick-grid">{BUDGETS.map(b=><button key={b} className={`pick-btn${form.budget===b?' active':''}`} onClick={()=>set('budget',b)}>{b}</button>)}</div>
        </div>
        <div className="form-group">
          <label className="form-label">Travel style</label>
          <div className="pick-grid">{TRAVEL_STYLES.map(s=><button key={s} className={`pick-btn${form.style===s?' active':''}`} onClick={()=>set('style',s)}>{s}</button>)}</div>
        </div>
        <div className="form-group">
          <label className="form-label">Notes (optional)</label>
          <textarea className="form-input" rows={2} placeholder="Interests, must-see places..." value={form.notes} onChange={e=>set('notes',e.target.value)} style={{resize:'vertical'}}/>
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-gold" disabled={!form.destination.trim()} onClick={()=>onSave({...form,id:uid(),createdAt:Date.now(),itinerary:null,budget:null})}>Create trip</button>
        </div>
      </div>
    </div>
  );
}

// ── Trip Card ────────────────────────────────────────────────────
function TripCard({ trip, onClick }){
  const total=(trip.itinerary||[]).reduce((s,d)=>s+d.activities.length,0);
  const done=(trip.itinerary||[]).reduce((s,d)=>s+d.activities.filter(a=>a.done).length,0);
  const pct=total?Math.round(done/total*100):0;
  return (
    <div className="trip-card" onClick={onClick}>
      <div className="card-dest">{trip.destination}</div>
      <div className="card-dates">{fmtDates(trip.startDate,trip.endDate)}</div>
      <div className="card-tags">
        {trip.style&&<span className="tag">{trip.style}</span>}
        {trip.budget&&<span className="tag">{trip.budget}</span>}
        {trip.itinerary&&<span className="tag">{trip.itinerary.length}d plan</span>}
        {trip.budgetEstimate&&<span className="tag tag-green">${Object.values(trip.budgetEstimate.categories||{}).reduce((s,v)=>s+v,0).toLocaleString()}</span>}
      </div>
      {total>0&&<div className="card-progress">{done}/{total} done<div className="prog-bar"><div className="prog-fill" style={{width:`${pct}%`}}/></div></div>}
    </div>
  );
}

// ── Map View ─────────────────────────────────────────────────────
function MapView({ trip, onClose }){
  const places = (trip.itinerary||[]).flatMap(d=>d.activities.map(a=>a.name));
  const query = places.slice(0,10).join(' | ') + ', ' + trip.destination;
  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
  return (
    <div className="overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal map-modal">
        <div className="modal-title">Route map</div>
        <div className="modal-sub">{trip.destination} — {places.length} places</div>
        <div className="map-places">
          {(trip.itinerary||[]).map((day,di)=>(
            <div key={di} className="map-day">
              <div className="map-day-label">Day {day.day} — {day.title}</div>
              {day.activities.map((a,ai)=>(
                <div key={ai} className="map-place">
                  <span className="map-pin">📍</span>
                  <a href={`https://www.google.com/maps/search/${encodeURIComponent(a.name+', '+trip.destination)}`} target="_blank" rel="noreferrer" className="map-link">{a.name}</a>
                </div>
              ))}
            </div>
          ))}
        </div>
        <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn btn-gold map-open-btn">Open all in Google Maps ↗</a>
        <div className="modal-actions" style={{marginTop:'0.75rem'}}>
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// ── Itinerary View ───────────────────────────────────────────────
function ItineraryView({ trip, onBack, onUpdate, onDelete }){
  const [loading, setLoading] = useState(false);
  const [loadingBudget, setLoadingBudget] = useState(false);
  const [error, setError] = useState(null);
  const [editActivity, setEditActivity] = useState(null); // {dayIdx, activity}
  const [showBudget, setShowBudget] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const total=(trip.itinerary||[]).reduce((s,d)=>s+d.activities.length,0);
  const done=(trip.itinerary||[]).reduce((s,d)=>s+d.activities.filter(a=>a.done).length,0);

  async function callAPI(prompt){
    const res = await fetch('/api/chat', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ prompt })
    });
    if(!res.ok) throw new Error('Server error: '+res.status);
    const data = await res.json();
    return data.content.map(b=>b.text||'').join('');
  }

  async function generate(){
    setLoading(true); setError(null);
    const days = countDays(trip.startDate, trip.endDate);
    const prompt = `Generate a ${days}-day travel itinerary for ${trip.destination}. Budget: ${trip.budget}. Style: ${trip.style}.${trip.notes?' Notes: '+trip.notes:''}
Reply with ONLY a raw JSON array, no markdown:
[{"day":1,"title":"Day title","activities":[{"id":"a1","name":"Place name","description":"Short description.","time":"9:00 AM"}]}]
${days} days, 3-4 activities each.`;
    try {
      const text = await callAPI(prompt);
      const match = text.match(/\[[\s\S]*\]/);
      if(!match) throw new Error('No itinerary in response');
      const parsed = JSON.parse(match[0]);
      const itinerary = parsed.map(day=>({...day,activities:day.activities.map(a=>({...a,done:false,id:a.id||uid()}))}));
      onUpdate({...trip, itinerary});
    } catch(e){ setError(e.message); }
    setLoading(false);
  }

  async function generateBudget(){
    setLoadingBudget(true); setError(null);
    const days = countDays(trip.startDate, trip.endDate);
    const places = (trip.itinerary||[]).flatMap(d=>d.activities.map(a=>a.name)).slice(0,8).join(', ');
    const prompt = `Estimate travel budget for ${trip.destination}, ${days} days, ${trip.budget} budget, ${trip.style} style.
Places: ${places}
Reply with ONLY raw JSON, no markdown:
{"categories":{"Accommodation":500,"Food":300,"Transport":200,"Activities":150,"Other":100},"notes":"Brief note about the estimate"}
Use realistic USD amounts for ${trip.budget} budget level.`;
    try {
      const text = await callAPI(prompt);
      const match = text.match(/\{[\s\S]*\}/);
      if(!match) throw new Error('No budget data');
      const budgetEstimate = JSON.parse(match[0]);
      onUpdate({...trip, budgetEstimate});
      setShowBudget(true);
    } catch(e){ setError(e.message); }
    setLoadingBudget(false);
  }

  function toggleAct(dayIdx, actId){
    const itinerary = trip.itinerary.map((day,di)=>
      di===dayIdx ? {...day,activities:day.activities.map(a=>a.id===actId?{...a,done:!a.done}:a)} : day
    );
    onUpdate({...trip,itinerary});
  }

  function saveEditedActivity(form){
    const itinerary = trip.itinerary.map((day,di)=>
      di===editActivity.dayIdx ? {...day,activities:day.activities.map(a=>a.id===editActivity.activity.id?{...a,...form}:a)} : day
    );
    onUpdate({...trip,itinerary});
    setEditActivity(null);
  }

  return (
    <div>
      <button className="back-btn" onClick={onBack}>← All trips</button>
      <div className="hero-dest">{trip.destination}</div>
      <div className="hero-meta">
        <span>📅 {fmtDates(trip.startDate,trip.endDate)}</span>
        <span>🎒 {trip.style}</span>
        <span>💳 {trip.budget}</span>
      </div>

      {trip.itinerary&&(
        <div className="stats-row">
          <div className="stat"><div className="stat-n">{trip.itinerary.length}</div><div className="stat-l">Days</div></div>
          <div className="stat"><div className="stat-n">{total}</div><div className="stat-l">Activities</div></div>
          <div className="stat"><div className="stat-n">{total?Math.round(done/total*100):0}%</div><div className="stat-l">Completed</div></div>
        </div>
      )}

      <div className="trip-actions">
        <button className="gen-btn" disabled={loading} onClick={generate}>
          {loading?<div className="spinner"/>:<span>✦</span>}
          {loading?'Generating…':trip.itinerary?'Regenerate':'Generate itinerary'}
        </button>
        {trip.itinerary&&(
          <>
            <button className="tool-btn" onClick={()=>setShowMap(true)}>🗺 Map</button>
            <button className="tool-btn" disabled={loadingBudget} onClick={trip.budgetEstimate?()=>setShowBudget(true):generateBudget}>
              {loadingBudget?'…':'💰'} {loadingBudget?'Estimating…':trip.budgetEstimate?'Budget':'Estimate budget'}
            </button>
          </>
        )}
        <button className="btn btn-danger" onClick={onDelete}>Delete</button>
      </div>

      {error&&<div className="err">Error: {error}</div>}

      {loading&&(
        <div className="loading-box">
          <div className="spinner big"/>
          <div className="loading-title">Crafting your itinerary…</div>
          <div className="loading-sub">Personalizing for {trip.style} travel in {trip.destination}</div>
        </div>
      )}

      {!loading&&trip.itinerary&&trip.itinerary.map((day,di)=>(
        <div className="day-block" key={di} style={{animationDelay:`${di*.07}s`}}>
          <div className="day-header">
            <span className="day-badge">Day {day.day}</span>
            <span className="day-title-text">{day.title}</span>
          </div>
          <div className="acts">
            {day.activities.map(a=>(
              <div key={a.id} className={`act${a.done?' done':''}`}>
                <div className={`check${a.done?' on':''}`} onClick={()=>toggleAct(di,a.id)}>
                  {a.done&&<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="#0e0e12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1.5,5 4,7.5 8.5,2.5"/></svg>}
                </div>
                <div className="act-info" onClick={()=>setEditActivity({dayIdx:di,activity:a})} style={{cursor:'pointer'}}>
                  <div className="act-name">{a.name} <span className="edit-hint">✎</span></div>
                  <div className="act-desc">{a.description}</div>
                  {a.time&&<div className="act-time">{a.time}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {!loading&&!trip.itinerary&&(
        <div className="empty"><div className="empty-icon">✦</div><h3>No itinerary yet</h3><p>Hit "Generate itinerary" to get a full day-by-day plan</p></div>
      )}

      {editActivity&&<EditActivityModal activity={editActivity.activity} onSave={saveEditedActivity} onClose={()=>setEditActivity(null)}/>}
      {showBudget&&trip.budgetEstimate&&<BudgetModal trip={trip} budget={trip.budgetEstimate} onClose={()=>setShowBudget(false)}/>}
      {showMap&&<MapView trip={trip} onClose={()=>setShowMap(false)}/>}
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────
export default function App(){
  const [trips, setTrips] = useState(()=>getTrips());
  const [activeId, setActiveId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(()=>saveTrips(trips),[trips]);

  const activeTrip = trips.find(t=>t.id===activeId);
  const save  = t => { setTrips(ts=>[...ts,t]); setActiveId(t.id); setShowCreate(false); };
  const upd   = t => setTrips(ts=>ts.map(x=>x.id===t.id?t:x));
  const del   = id => { setTrips(ts=>ts.filter(t=>t.id!==id)); setActiveId(null); };

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="logo">Wander<span>AI</span></div>
          <div className="header-sub">AI-powered trip planner</div>
        </div>
        {!activeId&&<button className="btn btn-gold" onClick={()=>setShowCreate(true)}>+ New trip</button>}
      </header>

      {!activeId&&(
        trips.length===0
          ? <div className="empty"><div className="empty-icon">✈</div><h3>No trips planned yet</h3><p>Create your first trip and let AI build the perfect itinerary</p><button className="btn btn-gold" onClick={()=>setShowCreate(true)}>Plan your first trip</button></div>
          : <><div className="section-lbl">{trips.length} trip{trips.length>1?'s':''}</div><div className="trips-grid">{trips.map(t=><TripCard key={t.id} trip={t} onClick={()=>setActiveId(t.id)}/>)}</div></>
      )}

      {activeId&&activeTrip&&(
        <ItineraryView trip={activeTrip} onBack={()=>setActiveId(null)} onUpdate={upd} onDelete={()=>del(activeId)}/>
      )}

      {showCreate&&<CreateModal onClose={()=>setShowCreate(false)} onSave={save}/>}
    </div>
  );
}
