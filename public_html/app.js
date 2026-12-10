/* ---------- fixed setup ---------- */
const PALETTE=['inquiry','hold','offer','confirmed','advancing','ready','settled'];
let STAGES=[
  {id:'inquiry',name:'Inquiry'},{id:'hold',name:'Hold'},{id:'offer',name:'Offer out'},
  {id:'confirmed',name:'Confirmed'},{id:'advancing',name:'Advancing'},{id:'ready',name:'Show ready'},{id:'settled',name:'Settled'}].map(x=>Object.assign({c:x.id},x));
const stageOf=id=>STAGES.find(x=>x.id===id)||STAGES[0];
const sc=id=>`var(--s-${stageOf(id).c||'inquiry'})`;
const TCOLS=[
  {id:'backlog',name:'Backlog',c:'var(--s-settled)',hint:'Parked. Not scheduled yet.'},
  {id:'todo',name:'Up next',c:'var(--accent)',ranked:true,hint:'In priority order. #1 is most urgent.'},
  {id:'doing',name:'In progress',c:'var(--s-advancing)',ranked:true},
  {id:'done',name:'Done',c:'var(--ok)'}];
const tcol=id=>TCOLS.find(x=>x.id===id)||TCOLS[0];
const SECTIONS=[
  {id:'lighting',name:'Lighting',abbr:'LX',items:['Lighting plot received','House rig covers the plot','Extra fixtures or haze arranged','Operator confirmed (touring LD or house)']},
  {id:'audio',name:'Audio',abbr:'AUD',items:['Input list received','Console and mic requests met','Monitor mixes confirmed','FOH engineer confirmed']},
  {id:'staging',name:'Staging',abbr:'STG',items:['Stage plot received','Risers and backline arranged','Load-in time confirmed','Power requirements met']},
  {id:'deco',name:'Deco',abbr:'DECO',items:['Look agreed with promoter','Materials sourced','Install scheduled','Strike plan set']},
  {id:'rider',name:'Rider verification',abbr:'RDR',items:['Rider received','Hospitality reviewed','Tech rider checked against house specs','Conflicts sent to agent','Signed off by both sides']}];
const FILE_TAGS=['General','Lighting','Audio','Staging','Deco','Rider','Fabrication','Floorplan'];
const TYPES={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',txt:'text/plain',csv:'text/csv',md:'text/markdown',mp4:'video/mp4'};
const ROOMS=[{id:'Reelworks',ab:'RW'},{id:'Tracks',ab:'TR'},{id:'Lounge',ab:'LG'},{id:'Basement',ab:'BS'}];
const roomAb=r=>{const x=ROOMS.find(y=>y.id===r);return x?x.ab:'--'};
const roomsAb=rs=>rs&&rs.length?rs.map(roomAb).join('/'):'--';
const roomsLabel=rs=>rs&&rs.length?rs.join(', '):'Room not set';
const FIRM=['confirmed','advancing','ready'];
const HOLDS={1:'1st hold',2:'2nd hold',3:'3rd hold'};

function blankSections(){const o={};SECTIONS.forEach(s=>o[s.id]={notes:'',items:s.items.map(t=>({t,d:false}))});return o}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

/* ---------- example data (marked example, removable) ---------- */
function sampleShows(base){
  const day=n=>{const d=new Date(base);d.setDate(d.getDate()+n);return iso(d)};
  const mk=(id,title,stage,off,doors,extra,ticks)=>{
    const sections=blankSections();
    Object.keys(ticks||{}).forEach(k=>sections[k].items.forEach((it,i)=>{it.d=i<ticks[k]}));
    return Object.assign({id,title,stage,room:'',date:off===null?'':day(off),doors,hold:1,contact:'',notes:'',example:true,files:[],links:[],waiting:[],created:Date.now(),sections},extra||{});
  };
  const a=[
    mk('ex-1','Glasshouse Choir (album tour)','inquiry',47,'19:00',{room:'Reelworks',contact:'Agent asked for a Friday in late December',notes:'Asked for avails only. No offer yet.'}),
    mk('ex-2','DJ Marrow b2b Kessa','hold',31,'22:00',{room:'Tracks',hold:1,contact:'North Fork Agency'}),
    mk('ex-3','Paper Lanterns','hold',31,'20:00',{room:'Tracks',hold:2,contact:'Self-booked',notes:'Second hold on Tracks behind DJ Marrow. Challenge if still unconfirmed in a week.'}),
    mk('ex-4','The Low Tide Orchestra','offer',24,'19:30',{room:'Reelworks',contact:'Tidewater Booking',notes:'Offer sent: guarantee vs 80% door.'},{rider:1}),
    mk('ex-5','Velvet Static','confirmed',17,'20:00',{room:'Lounge',contact:'Tour manager: Rae'},{rider:2,audio:1,staging:1}),
    mk('ex-6','Night Market: Neon Bazaar','advancing',9,'21:00',{room:'Basement',contact:'Promoter: Sol',notes:'Themed night. Deco install needs the room from 2 PM.'},{lighting:2,audio:3,staging:2,deco:2,rider:4}),
    mk('ex-7','Harbor Kings + guests','ready',3,'19:00',{room:'Tracks',contact:'Tour manager: Dee'},{lighting:4,audio:4,staging:4,deco:4,rider:5}),
    mk('ex-8','Open Decks Thursday','settled',-6,'21:00',{room:'Lounge'},{lighting:4,audio:4,staging:4,deco:4,rider:5})
  ];
  a[5].sections.lighting.notes='Wants UV wash over the dance floor and heavy haze. We have 4 UV bars; renting 4 more.';
  a[5].sections.audio.notes='Two CDJ-3000 and a DJM-A9 on the booth. One wireless mic for the host.';
  a[4].sections.rider.notes='Rider asks for a grand piano. We have an upright only; flagged to Rae.';
  a[4].waiting=[{id:'w1',email:'rae@example.com',what:'Confirm whether an upright piano works',done:false,at:Date.now()}];
  return a;
}
function sampleTeam(){return [
  {name:'Mara (example)',email:'mara@example.com',role:'Fabricator',example:true},
  {name:'Theo (example)',email:'theo@example.com',role:'Fabricator',example:true},
  {name:'Priya (example)',email:'priya@example.com',role:'Lighting tech',example:true}]}
function sampleTasks(base){
  const day=n=>{const d=new Date(base);d.setDate(d.getDate()+n);return iso(d)};
  const st=(...l)=>l.map(x=>({t:x.replace(/^\+/,''),d:x[0]==='+'}));
  return [
    {id:'ext-1',title:'Build new DJ booth facade',col:'todo',rank:0,assignee:'mara@example.com',due:day(18),room:'Tracks',notes:'Booth is 2.4 m wide. Plywood frame with an LED strip channel along the front.',items:st('+Measure booth','Cut frame','Paint and fit LED channel')},
    {id:'ext-3',title:'Repair Lounge riser legs',col:'todo',rank:1,assignee:'theo@example.com',due:day(4),room:'Lounge',items:st('Replace two cracked legs','Add felt pads')},
    {id:'ext-4',title:'Service the haze machines',col:'todo',rank:2,assignee:'priya@example.com',due:day(10),room:'',items:st('Clean fluid lines','Test output')},
    {id:'ext-2',title:'UV-reactive panels for Neon Bazaar',col:'doing',rank:0,assignee:'mara@example.com',due:day(7),room:'Basement',notes:'Six 1.2 x 2.4 m panels. Store flat after the event so they can be reused.',items:st('+Buy UV paint','Prime panels','Paint artwork'),
      waiting:[{id:'w2',email:'sol@example.com',what:'Approve the panel artwork',done:false,at:Date.now()}]},
    {id:'ext-5',title:'Lockable merch table',col:'backlog',rank:0,assignee:'',due:'',room:'',notes:'Nice to have before festival season.'},
    {id:'ext-6',title:'Reelworks bar signage',col:'done',rank:0,assignee:'theo@example.com',due:day(-3),room:'Reelworks',doneAt:Date.now()-3*864e5,items:st('+Cut letters','+Mount above bar')}
  ].map(t=>Object.assign({example:true,created:Date.now(),files:[],links:[],waiting:[],notes:'',items:[]},t));
}

/* ---------- state ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shows=new Map(), tasks=new Map(), dirty=new Set(), timers={}, writing={}, again={};
let team=[], teamDirty=false, teamTimer=null;
let db=null, assets=null, emailDetected=false, myEmail='', mode='loading';
let view='events', roomFilter='all', personFilter='all', waitMine=false;
let me=null, users=[], mailOn=false, offline=false, resetFor=null, removeFor=null;
let open=null, back=[], confirmDel=false, menuFor=null, menuMode=null, cfgChain=Promise.resolve();
const openSecs=new Set(['rider']);
const now=new Date(); let calY=now.getFullYear(), calM=now.getMonth();
function lsGet(k){try{return localStorage.getItem(k)||''}catch(e){return ''}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
myEmail=lsGet('eb-me');
const mapOf=k=>k==='task'?tasks:shows;
function find(id){if(shows.has(id))return {k:'show',id,c:shows.get(id)};if(tasks.has(id))return {k:'task',id,c:tasks.get(id)};return null}
const cur=()=>open&&open.k!=='team'&&open.k!=='feedback'?mapOf(open.k).get(open.id):null;
// Gates every "remove this" control (checklist/ROS/vendor/waiting/file
// rows, linked-card unlink, poster removal, whole-card delete) to admins
// only - crew can still add and edit everything, and move a card to its
// finished stage, just not remove data from it. Hiding the control here is
// the UI half of this; api.php enforces the same rule server-side (see
// enforce_no_array_shrink()'s comment there), since a hidden button alone
// wouldn't stop a direct API call.
const isAdmin=()=>!!me&&me.role==='admin';

function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,4200)}
function parseDate(s){if(!s)return null;const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2])}
function fmtTime(t){if(!t)return '';const p=t.split(':').map(Number);const h=p[0]%12||12;return h+':'+String(p[1]).padStart(2,'0')+(p[0]<12?' AM':' PM')}
function fmtDate(s){const d=parseDate(s);return d?d.toLocaleDateString('en-US',{month:'short',day:'numeric'}):''}
function daysTo(s){const d=parseDate(s);if(!d)return null;const t=new Date(now.getFullYear(),now.getMonth(),now.getDate());return Math.round((d-t)/864e5)}
function prog(s,id){const it=(s.sections&&s.sections[id]&&s.sections[id].items)||[];return {done:it.filter(i=>i.d).length,total:it.length}}
function listOf(c,sec){return sec==='__steps'?c.items:c.sections[sec].items}
function defaultRunOfShow(){return ['Load-in','Soundcheck','Doors','Support set time','Headliner set time','Curfew / End','Strike'].map(label=>({label,value:''}))}
const SECURITY_TEXT_FIELDS=['outsideSecurity','entryRequirements','riderSecurity','parkingClosures','metalDetector','staffNames','emsCompany'];
function defaultSecurity(){const o={};SECURITY_TEXT_FIELDS.forEach(k=>o[k]='');o.emsConfirmed=false;return o}
// Artist-comfort/logistics needs - distinct from the technical "Rider
// verification" checklist in SECTIONS (stage/production requirements).
// "Hospitality reviewed" in that checklist refers to having gone through
// these details, not to storing them - this is where they actually live.
const HOSPITALITY_FIELDS=['greenRoom','rider','food','lodging','transportation'];
function defaultHospitality(){const o={};HOSPITALITY_FIELDS.forEach(k=>o[k]='');return o}
const LEAD_ROLES=[{id:'ld',label:'LD'},{id:'soundEngineer',label:'Sound engineer'},{id:'tourManager',label:'Tour manager'},{id:'stageManager',label:'Stage manager'},{id:'houseOpeningProductionManager',label:'House opening production manager'},{id:'houseClosingEventManager',label:'House closing event manager'}];
// Sentinel select value meaning "not house staff - filled by an outside/
// touring person instead", picked for a LEAD_ROLES role. Can't collide
// with a real email (no @), so it's unambiguous against the people()
// options sharing that same <select>.
const LEAD_OUTSIDE='__outside__';
function defaultLeads(){const o={};LEAD_ROLES.forEach(r=>o[r.id]='');return o}
const AGE_GROUPS=['All ages','18+','21+'];
function normalize(k,c){
  c.title=c.title||'';c.notes=c.notes||'';
  c.files=Array.isArray(c.files)?c.files:[];c.links=Array.isArray(c.links)?c.links:[];
  c.waiting=Array.isArray(c.waiting)?c.waiting.filter(w=>w&&w.email):[];
  c.comments=Array.isArray(c.comments)?c.comments.filter(x=>x&&x.text):[];
  // Per-person, per-section "you were @mentioned here and haven't seen it
  // yet" flags - {email: [sectionId, ...]}. Purely a display affordance
  // (drives the red "!" badge + forced-open in collapsible()), never
  // security-sensitive, so it's normalized loosely: drop anything that
  // isn't a plain object of email->array-of-strings.
  c.mentionFlags=(c.mentionFlags&&typeof c.mentionFlags==='object'&&!Array.isArray(c.mentionFlags))?c.mentionFlags:{};
  Object.keys(c.mentionFlags).forEach(email=>{
    c.mentionFlags[email]=Array.isArray(c.mentionFlags[email])?[...new Set(c.mentionFlags[email].map(String))]:[];
  });
  if(k==='task'){c.room=c.room||'';c.items=Array.isArray(c.items)?c.items:[];if(!TCOLS.some(x=>x.id===c.col))c.col='backlog';
    c.rank=typeof c.rank==='number'?c.rank:0;c.assignee=String(c.assignee||'').toLowerCase();c.due=c.due||'';c.created=c.created||0}
  else{
    // Multi-room support: a show can now use more than one room at once.
    // Migrates the old single `room` string (still how tasks store it) onto
    // a `rooms` array the first time an older card is loaded; once a card
    // has a `rooms` array, that's authoritative even if it's empty (don't
    // re-derive from a stale `room` a later save never cleared).
    c.rooms=Array.isArray(c.rooms)?c.rooms.filter(r=>ROOMS.some(x=>x.id===r)):(c.room?[c.room]:[]);
    delete c.room;
    // Run of show: a fixed list of {label,value} lines, pre-populated with a
    // standard set so there's something to just fill in rather than build
    // from scratch. Only seeds the default set when truly absent (not an
    // array at all) - an existing, even emptied-out, array is left alone so
    // deliberately clearing it doesn't keep bringing the defaults back.
    c.runOfShow=Array.isArray(c.runOfShow)?c.runOfShow.map(r=>({label:String((r&&r.label)||''),value:String((r&&r.value)||'')})):defaultRunOfShow();
    // Ages allowed used to live inside the security block; read before
    // security gets reassigned below so an older card's value still migrates.
    c.ageGroup=c.ageGroup||(c.security&&c.security.ageGroup)||'';
    // Security & EMS: fixed set of fields, filling in any missing keys
    // (older cards, or a key added here later) without disturbing values
    // already saved for the keys that do exist.
    c.security=Object.assign(defaultSecurity(),c.security&&typeof c.security==='object'?c.security:{});
    SECURITY_TEXT_FIELDS.forEach(k=>c.security[k]=String(c.security[k]||''));
    delete c.security.ageGroup;
    c.security.emsConfirmed=!!c.security.emsConfirmed;
    // Hospitality: green room, food, lodging, transportation, and the
    // artist's hospitality rider - same fixed-fields-filled-in-place
    // pattern as Security & EMS above.
    c.hospitality=Object.assign(defaultHospitality(),c.hospitality&&typeof c.hospitality==='object'?c.hospitality:{});
    HOSPITALITY_FIELDS.forEach(k=>c.hospitality[k]=String(c.hospitality[k]||''));
    // Crew leads (main module), shared artist fields, and the shared vendors list.
    c.leads=Object.assign(defaultLeads(),c.leads&&typeof c.leads==='object'?c.leads:{});
    // Production manager used to be one role; migrate an older card's value
    // onto the new house-opening slot before the generic LEAD_ROLES pass
    // below (which only touches keys that still exist in LEAD_ROLES).
    if(c.leads.productionManager&&!c.leads.houseOpeningProductionManager)c.leads.houseOpeningProductionManager=c.leads.productionManager;
    delete c.leads.productionManager;
    LEAD_ROLES.forEach(r=>c.leads[r.id]=String(c.leads[r.id]||''));
    // A lead role can be filled by someone outside the house team/roster
    // entirely (e.g. a touring act's own tour manager) - selecting the
    // LEAD_OUTSIDE sentinel in that role's dropdown reveals manual name/
    // contact fields here instead of picking from people().
    c.leadsOutside=c.leadsOutside&&typeof c.leadsOutside==='object'?c.leadsOutside:{};
    LEAD_ROLES.forEach(r=>{const o=c.leadsOutside[r.id]=(c.leadsOutside[r.id]&&typeof c.leadsOutside[r.id]==='object')?c.leadsOutside[r.id]:{};o.name=String(o.name||'');o.contact=String(o.contact||'')});
    c.headliner=c.headliner||'';c.openers=c.openers||'';
    c.vendors=Array.isArray(c.vendors)?c.vendors.map(v=>({name:String((v&&v.name)||''),providing:String((v&&v.providing)||''),contact:String((v&&v.contact)||'')})):[];
    // Event poster image: a single optional image shown at the top of the
    // card, plus a persisted display height so a resize (drag the bottom
    // edge, same as a textarea) survives a reload. Only ever set via the
    // upload flow in uploadPoster(), so a malformed value here just means
    // an older/foreign doc - fall back to no poster rather than guess.
    c.poster=(c.poster&&typeof c.poster==='object'&&c.poster.id)?{id:String(c.poster.id),name:String(c.poster.name||'poster'),type:String(c.poster.type||''),size:Number(c.poster.size)||0}:null;
    c.posterHeight=Number(c.posterHeight)>0?Math.round(Number(c.posterHeight)):220;
    c.sections=c.sections||{};SECTIONS.forEach(x=>{const s=c.sections[x.id]=c.sections[x.id]||{};s.notes=s.notes||'';s.items=Array.isArray(s.items)?s.items:[];
      if(x.id!=='rider'){
        s.lead=s.lead||'';s.support=s.support||'';s.rental=s.rental||'';s.riderDetails=s.riderDetails||'';s.contacts=s.contacts||'';
        // Marks that a specific position is being covered by an outside/
        // touring crew member rather than house staff - separate from (and
        // doesn't replace) the house lead/support dropdowns above.
        if(x.id==='audio'){s.outsideA1=!!s.outsideA1;s.outsideFOH=!!s.outsideFOH;s.outsideMonitor=!!s.outsideMonitor}
        if(x.id==='lighting'){s.vj=s.vj||'';s.vjOutside=!!s.vjOutside;s.outsideLead=!!s.outsideLead;s.outsideSupport=!!s.outsideSupport}
      }})}
  return c}
const openWaits=c=>c.waiting.filter(w=>!w.done);
const waitsMe=c=>!!myEmail&&openWaits(c).some(w=>w.email===myEmail);
const liveLinks=c=>c.links.filter(id=>find(id));
function people(){const out=team.map(p=>({email:p.email,name:p.name||p.email,role:p.role||''}));
  users.forEach(u=>{if(!out.some(p=>p.email===u.email))out.push({email:u.email,name:u.name||u.email,role:'Login'})});return out}
function personName(email){const p=people().find(x=>x.email===email);return p&&p.name?p.name:email}

/* ---------- @mentions (any free-text field) ----------
   Typing @FirstName in any wired text field (see registerMentions() call
   sites below) tags that teammate: flags the containing section red for
   them (collapsible()) and emails them (server-side, mailer.php's
   notify_changes() mirrors this same first-name resolution independently,
   since the email has to be sent from a PUT the server already has, not
   from this tab). Resolving by first name alone is inherently lossy - two
   teammates sharing a first name is genuinely ambiguous, so it's treated
   as "no match" rather than guessing; the autocomplete below exists
   mainly so people don't have to find out about that the hard way. */
const MENTION_RE=/@([A-Za-z][A-Za-z'-]{1,30})/g;
function resolveMentionName(firstName){
  const q=firstName.toLowerCase();
  const matches=people().filter(p=>p.name&&p.name.trim().split(/\s+/)[0].toLowerCase()===q);
  return matches.length===1?matches[0]:null;
}
// Every @FirstName in text that resolves to exactly one teammate, deduped
// by email (mentioning the same person twice in one field only counts once).
function extractMentions(text){
  if(!text)return [];
  const seen=new Map();let m;MENTION_RE.lastIndex=0;
  while((m=MENTION_RE.exec(text))){const p=resolveMentionName(m[1]);if(p&&!seen.has(p.email))seen.set(p.email,p)}
  return [...seen.values()];
}
// Mentions present in newText but not resolvable from oldText - "new" is
// judged by comparing against the field's own previous value (not a
// separate seen-log), so editing other fields never re-fires a mention
// that's already sitting unchanged in this one, but deleting and retyping
// the same @name does re-fire it - that matches what someone doing that
// would actually want.
function diffNewMentions(oldText,newText){
  const before=new Set(extractMentions(oldText).map(p=>p.email));
  return extractMentions(newText).filter(p=>!before.has(p.email));
}
// Called after any mentionable field changes. Flags each newly-mentioned
// person for this card's `sectionId` (the collapsible section the field
// lives in, or 'main' for the always-visible top-of-card fields) -
// collapsible() clears the flag the moment that section is shown to them.
// Returns true if anything changed, so callers know a save() is needed.
function registerMentions(c,sectionId,oldText,newText){
  const fresh=diffNewMentions(oldText,newText);
  if(!fresh.length)return false;
  fresh.forEach(p=>{
    const list=c.mentionFlags[p.email]=c.mentionFlags[p.email]||[];
    if(!list.includes(sectionId))list.push(sectionId);
  });
  return true;
}

/* ---------- saving ---------- */
const key=(k,id)=>k+':'+id;
function save(k,id){if(!db)return;const kk=key(k,id);dirty.add(kk);clearTimeout(timers[kk]);timers[kk]=setTimeout(()=>flush(k,id),500)}
async function flush(k,id){
  const kk=key(k,id);if(writing[kk]){again[kk]=true;return}
  writing[kk]=true;const c=mapOf(k).get(id);
  try{if(c){const body=JSON.parse(JSON.stringify(c));delete body.id;await db.doc((k==='task'?'tasks/':'shows/')+id).set(body);
    /* Mirrors the write into db's own store immediately, not just the shows/tasks map. Without this, a
       just-created or just-edited card is only protected from the next poll's "seen" sweep (see sub()
       below) by the `dirty` flag below, which clears the instant this save succeeds - if any *other*
       card's change arrives on a poll before this one's own change round-trips back, the sweep sees
       this id "missing" from db's accumulated state and deletes it from view, closing an open drawer
       mid-edit. Keeping db's store in lockstep with every local write closes that gap entirely. */
    db.apply(k==='task'?'tasks':'shows',id,body)}}
  catch(e){if(e&&e.status===401)return;toast(e&&e.status&&e.status!==500?e.message:'Could not save that change. Check your connection and try again.')}
  writing[kk]=false;if(again[kk]){again[kk]=false;flush(k,id)}else dirty.delete(kk);
}
function saveCfg(path,body){if(!db)return;cfgChain=cfgChain.then(()=>db.doc(path).set(body)).catch(()=>toast('Could not save that setting.'))}
function saveStages(){saveCfg('config/board',{stages:JSON.parse(JSON.stringify(STAGES))})}
function saveTeam(now){if(!db)return;teamDirty=true;clearTimeout(teamTimer);
  teamTimer=setTimeout(()=>{saveCfg('config/team',{people:JSON.parse(JSON.stringify(team))});cfgChain.then(()=>teamDirty=false)},now?0:600)}
async function removeCard(k,id){
  const c=mapOf(k).get(id);if(!c)return;
  for(const o of c.links){const r=find(o);if(r){r.c.links=r.c.links.filter(x=>x!==id);save(r.k,o)}}
  mapOf(k).delete(id);const kk=key(k,id);clearTimeout(timers[kk]);dirty.delete(kk);
  if(db){try{await db.doc((k==='task'?'tasks/':'shows/')+id).delete();db.apply(k==='task'?'tasks':'shows',id,null)}catch(e){toast('Could not delete that card.')}
    if(assets)for(const f of c.files){try{await assets.delete(f.id)}catch(e){}}}
}
function addLink(a,b){const A=find(a),B=find(b);if(!A||!B||a===b)return;
  if(!A.c.links.includes(b)){A.c.links.push(b);save(A.k,a)}if(!B.c.links.includes(a)){B.c.links.push(a);save(B.k,b)}}
function removeLink(a,b){const A=find(a),B=find(b);
  if(A){A.c.links=A.c.links.filter(x=>x!==b);save(A.k,a)}if(B){B.c.links=B.c.links.filter(x=>x!==a);save(B.k,b)}}

/* ---------- task priority ---------- */
const byRank=(a,b)=>(a.rank-b.rank)||((a.created||0)-(b.created||0));
function colTasks(col,exceptId){const l=[...tasks.values()].filter(t=>t.col===col&&t.id!==exceptId);
  return col==='done'?l.sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)):l.sort(byRank)}
function placeTask(t,col,index){
  const list=colTasks(col,t.id);index=Math.max(0,Math.min(index,list.length));
  const prev=list[index-1],next=list[index];
  t.rank=prev&&next?(prev.rank+next.rank)/2:prev?prev.rank+1:next?next.rank-1:0;
  if(col==='done'&&t.col!=='done')t.doneAt=Date.now();
  t.col=col;save('task',t.id);
}

/* ---------- filters ---------- */
function visibleShows(){return [...shows.values()].filter(s=>(roomFilter==='all'||s.rooms.includes(roomFilter))&&(!waitMine||waitsMe(s)))}
function visibleTasks(){return [...tasks.values()].filter(t=>(personFilter==='all'||t.assignee===personFilter)&&(!waitMine||waitsMe(t)))}
function others(s){return s.date&&s.rooms.length?[...shows.values()].filter(o=>o.id!==s.id&&o.date===s.date&&o.rooms.some(r=>s.rooms.includes(r))&&o.stage!=='settled'):[]}
function clash(s){return FIRM.includes(s.stage)&&others(s).some(o=>FIRM.includes(o.stage))}
const sortByDate=list=>list.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||String(a.title).localeCompare(String(b.title)));

/* ---------- cards ---------- */
// Events show the actual names of whoever is currently assigned (via
// c.waiting - see waitBlock()'s comment on why the field keeps its old
// internal name) directly on the card front, per request; tasks already
// show their one primary assignee in the meta line (taskCard() below), so
// they keep the older "waiting on N people" phrasing here instead, which
// still correctly describes a *different* concept for tasks (people
// waiting on task-related info, not who the task is assigned to).
function pills(c,kind){const w=openWaits(c);if(!w.length)return '';const me=waitsMe(c);
  if(kind==='show')return `<div class="pills"><span class="pill${me?' me':''}">${esc(w.map(x=>personName(x.email)).join(', '))}</span></div>`;
  return `<div class="pills"><span class="pill${me?' me':''}">${me?'Waiting on you':'Waiting on '+w.length+(w.length===1?' person':' people')}</span></div>`}
function extras(c){const p=[];const nf=c.files.length,nl=liveLinks(c).length;
  if(nf)p.push(nf+(nf===1?' file':' files'));if(nl)p.push(nl+(nl===1?' link':' links'));return p.join(' · ')}
function eventCard(s,drag){
  const d=parseDate(s.date),n=daysTo(s.date);
  const dateb=d?`<div class="dateblock"><span class="dow">${d.toLocaleDateString('en-US',{weekday:'short'}).toUpperCase()}</span><span class="day">${d.getDate()}</span><span class="mon">${d.toLocaleDateString('en-US',{month:'short'}).toUpperCase()}</span></div>`
               :`<div class="dateblock tbd"><span class="day">TBD</span></div>`;
  const meta=[roomsLabel(s.rooms),s.doors?'Doors '+fmtTime(s.doors):'',s.stage==='hold'?HOLDS[s.hold]||'':''].filter(Boolean).join(' · ');
  const meters=SECTIONS.map(x=>{const p=prog(s,x.id);const w=p.total?Math.round(p.done/p.total*100):0;
    return `<span class="m${p.total&&p.done===p.total?' full':''}" title="${esc(x.name)}: ${p.done} of ${p.total}">${x.abbr}<i><u style="width:${w}%"></u></i></span>`}).join('');
  let when='';if(n!==null&&s.stage!=='settled'){when=n<0?`${-n}d ago`:n===0?'Tonight':n===1?'Tomorrow':`In ${n} days`}
  const soon=n!==null&&n>=0&&n<=7&&s.stage!=='ready'&&s.stage!=='settled';
  return `<article class="card${waitsMe(s)?' mine':''}" tabindex="0" role="button" ${drag?'draggable="true"':''} data-k="show" data-id="${esc(s.id)}" aria-label="Open ${esc(s.title||'Untitled event')}">
    ${dateb}<div><h3>${esc(s.title||'Untitled event')}</h3><p class="meta">${esc(meta)}</p></div>
    <div class="meters">${meters}</div>${pills(s,'show')}
    <div class="foot"><span>${extras(s)||'No files'}${s.example?' · <span class="tag">Example</span>':''}</span><span class="${soon||clash(s)?'soon':''}">${clash(s)?'Double-booked':when}</span></div>
  </article>`;
}
function taskCard(t,n,drag){
  const col=tcol(t.col);
  const pri=t.col==='done'?'<span class="mon">DONE</span><span class="day">&#10003;</span>':n?`<span class="mon">PRI</span><span class="day">${n}</span>`:'<span class="mon">LATER</span><span class="day">&ndash;</span>';
  const due=t.due?daysTo(t.due):null;
  const dueTxt=!t.due?'':t.col==='done'?fmtDate(t.due):due<0?`Overdue ${-due}d`:due===0?'Due today':due===1?'Due tomorrow':'Due '+fmtDate(t.due);
  const late=t.due&&t.col!=='done'&&t.col!=='backlog'&&due<=1;
  const steps=t.items.length?t.items.filter(i=>i.d).length+'/'+t.items.length+' steps':'';
  const meta=[t.assignee?personName(t.assignee):'Unassigned',t.room].filter(Boolean).join(' · ');
  const left=[steps,extras(t)].filter(Boolean).join(' · ');
  return `<article class="card${waitsMe(t)?' mine':''}" tabindex="0" role="button" ${drag?'draggable="true"':''} data-k="task" data-id="${esc(t.id)}" aria-label="Open task ${esc(t.title||'Untitled task')}">
    <div class="dateblock pri" style="--c:${col.c}">${pri}</div><div><h3>${esc(t.title||'Untitled task')}</h3><p class="meta">${esc(meta)}</p></div>${pills(t,'task')}
    <div class="foot"><span>${left||'No steps yet'}${t.example?' · <span class="tag">Example</span>':''}</span><span class="${late?'soon':''}">${esc(dueTxt)}</span></div>
  </article>`;
}

/* ---------- column menu (event stages) ---------- */
function colMenu(st,n){
  const i=STAGES.indexOf(st);
  if(menuMode==='rename')return `<div class="colmenu"><input type="text" id="rename-in" class="rename-in" value="${esc(st.name)}" maxlength="40" aria-label="Column name"><div class="row"><button type="button" class="btn small primary" data-act="col-rename-save">Save name</button><button type="button" class="btn small" data-act="col-cancel">Cancel</button></div></div>`;
  if(menuMode==='remove'){const to=STAGES[i>0?i-1:1];return `<div class="colmenu"><p>Remove "${esc(st.name)}"?${n?` Its ${n} ${n===1?'event moves':'events move'} to "${esc(to.name)}".`:''}</p><div class="row"><button type="button" class="btn small danger" data-act="col-remove-yes">Remove column</button><button type="button" class="btn small" data-act="col-cancel">Keep it</button></div></div>`}
  return `<div class="colmenu"><button type="button" class="mi" data-act="col-rename">Rename</button>${i>0?'<button type="button" class="mi" data-act="col-left">Move left</button>':''}${i<STAGES.length-1?'<button type="button" class="mi" data-act="col-right">Move right</button>':''}<button type="button" class="mi" data-act="col-add">Add a column after this</button>${STAGES.length>1?'<button type="button" class="mi del" data-act="col-remove">Remove column</button>':''}</div>`;
}
function commitRename(){const el=$('#rename-in'),st=STAGES.find(x=>x.id===menuFor);const v=el?el.value.trim():'';if(st&&v&&v!==st.name){st.name=v;saveStages()}menuFor=null;menuMode=null;renderMain();if(open)renderDrawer()}
function focusRename(){const el=$('#rename-in');if(el){el.focus();el.select()}}

/* ---------- main render ---------- */
function renderFilters(){
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
  $('#new-card').textContent=view==='tasks'?'+ New task':'+ New event';
  let h='';
  if(view==='tasks'){
    const opts=[['all','Everyone'],...people().map(p=>[p.email,p.name]),['','Unassigned']];
    h+=`<div class="seg" role="group" aria-label="Assigned to">${opts.map(([v,l])=>`<button type="button" data-person="${esc(v)}" aria-pressed="${personFilter===v}">${esc(l)}</button>`).join('')}</div>`;
  }else{
    h+=`<div class="seg" role="group" aria-label="Room">${[['all','All rooms'],...ROOMS.map(r=>[r.id,r.id])].map(([v,l])=>`<button type="button" data-room="${v}" aria-pressed="${roomFilter===v}">${l}</button>`).join('')}</div>`;
  }
  const n=myEmail?[...shows.values(),...tasks.values()].filter(waitsMe).length:0;
  h+=`<span class="spacer"></span><button type="button" class="btn small toggle" data-act="wait-mine" aria-pressed="${waitMine}" title="${myEmail?'Show only cards waiting on '+esc(myEmail):'Set your email to see what is waiting on you'}">Waiting on me${myEmail?`<b>${n}</b>`:''}</button>
      <button type="button" class="btn small" data-act="team">Team${team.length?`<b>${team.length}</b>`:''}</button>`;
  $('#filters').innerHTML=h;
}
function renderNotes(){
  const el=$('#notes');const ex=[...shows.values(),...tasks.values()].filter(s=>s.example).length+team.filter(p=>p.example).length;let h='';
  if(mode==='down')h+=`<div class="note bad"><strong>Can't reach the board server.</strong> Check that it is running, then reload this page.</div>`;
  else if(offline)h+=`<div class="note"><strong>Reconnecting…</strong> Changes made by others will appear once the connection is back.</div>`;
  else if(mode==='loading')h+=`<div class="note">Loading the board…</div>`;
  else if(mode==='slow')h+=`<div class="note">Can't reach the saved board yet. Still trying.</div>`;
  else if(view==='tasks'&&!tasks.size)h+=`<div class="note"><strong>No tasks yet.</strong> Add your crew under Team, then add a task. Or load example tasks to try it out. <button type="button" class="btn small" data-act="load-examples">Load examples</button></div>`;
  else if(view!=='tasks'&&!shows.size)h+=`<div class="note"><strong>No events on the board yet.</strong> Add your first event, or load examples to try it out. <button type="button" class="btn small" data-act="load-examples">Load examples</button></div>`;
  else if(ex)h+=`<div class="note"><strong>Example cards are on the board.</strong> They are made up, so drag and edit freely.${view==='tasks'&&!tasks.size?'':''} <button type="button" class="btn small" data-act="load-examples">Add missing examples</button> <button type="button" class="btn small" data-act="clear-examples">Remove examples</button></div>`;
  if(waitMine)h+=`<div class="note"><strong>Showing only cards waiting on ${esc(myEmail)}.</strong> <button type="button" class="btn small" data-act="wait-mine">Show everything</button></div>`;
  el.innerHTML=h;
}
function renderMain(){
  renderFilters();renderNotes();
  const main=$('#main');
  // Re-rendering replaces .board wholesale (new element, scrollLeft=0 by
  // default), so a change arriving via polling - even someone else's,
  // anywhere on the board - would otherwise snap a scrolled-right view back
  // to the first column. Same fix as renderDrawer() already applies to its
  // own scroll position, just for the board's horizontal scroll instead.
  const oldBoard=main.querySelector('.board');const sl=oldBoard?oldBoard.scrollLeft:0;
  if(view==='events'){
    const all=visibleShows();
    main.innerHTML=`<div class="board">`+STAGES.map(st=>{
      const list=sortByDate(all.filter(s=>stageOf(s.stage).id===st.id));
      return `<section class="col" data-stage="${st.id}" style="--c:${sc(st.id)}"><h2><span class="nm">${esc(st.name)}</span><span class="ct">${list.length}</span><button type="button" class="x dots" data-act="col-menu" data-stage="${st.id}" aria-label="Options for ${esc(st.name)} column" aria-expanded="${menuFor===st.id}">&#8943;</button></h2>${menuFor===st.id?colMenu(st,list.length):''}${list.map(s=>eventCard(s,true)).join('')||'<div class="empty">Drop an event here</div>'}</section>`}).join('')+`</div>`;
  }else if(view==='tasks'){
    const all=visibleTasks();
    main.innerHTML=`<div class="board">`+TCOLS.map(col=>{
      const list=all.filter(t=>t.col===col.id);
      if(col.id==='done')list.sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));else list.sort(byRank);
      return `<section class="col" data-tcol="${col.id}" style="--c:${col.c}"><h2><span class="nm">${col.name}</span><span class="ct">${list.length}</span></h2>${col.hint?`<p class="colhint">${col.hint}</p>`:''}${list.map((t,i)=>taskCard(t,col.ranked?i+1:null,true)).join('')||'<div class="empty">Drop a task here</div>'}</section>`}).join('')+`</div>`;
  }else{
    const first=new Date(calY,calM,1),start=new Date(calY,calM,1-first.getDay());
    const evs=visibleShows().filter(s=>s.date);
    const tks=[...tasks.values()].filter(t=>t.due&&t.col!=='done'&&(roomFilter==='all'||t.room===roomFilter)&&(!waitMine||waitsMe(t)));
    const byDate={};evs.forEach(s=>(byDate[s.date]=byDate[s.date]||{e:[],t:[]}).e.push(s));tks.forEach(t=>(byDate[t.due]=byDate[t.due]||{e:[],t:[]}).t.push(t));
    let cells='';const today=iso(now);
    for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const k=iso(d);
      if(i>=35&&d.getMonth()!==calM&&i%7===0)break;
      const b=byDate[k]||{e:[],t:[]};
      cells+=`<div class="day-cell${d.getMonth()!==calM?' out':''}${k===today?' today':''}"><button type="button" class="daynum" data-newdate="${k}" title="Add an event on this date">${d.getDate()}</button>${
        sortByDate(b.e).map(s=>`<button type="button" class="chip" data-k="show" data-id="${esc(s.id)}" style="--c:${sc(s.stage)}" title="${esc(s.title)} · ${esc(roomsLabel(s.rooms))} · ${esc(stageOf(s.stage).name)}"><span class="rm">${roomsAb(s.rooms)}</span>${esc(s.title||'Untitled event')}</button>`).join('')}${
        b.t.map(t=>`<button type="button" class="chip task" data-k="task" data-id="${esc(t.id)}" style="--c:${tcol(t.col).c}" title="Task due: ${esc(t.title)} · ${esc(t.assignee?personName(t.assignee):'Unassigned')}"><span class="rm">TASK</span>${esc(t.title||'Untitled task')}</button>`).join('')}</div>`}
    const inM=s=>{const d=parseDate(s);return d&&d.getFullYear()===calY&&d.getMonth()===calM};
    const agenda=[...evs.filter(s=>inM(s.date)).map(s=>({d:s.date,h:eventCard(s,false)})),...tks.filter(t=>inM(t.due)).map(t=>({d:t.due,h:taskCard(t,null,false)}))].sort((a,b)=>a.d.localeCompare(b.d));
    main.innerHTML=`<div class="calhead"><h2>${first.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2>
      <button type="button" class="btn small" data-act="cal-prev" aria-label="Previous month">&larr;</button>
      <button type="button" class="btn small" data-act="cal-today">Today</button>
      <button type="button" class="btn small" data-act="cal-next" aria-label="Next month">&rarr;</button></div>
      <div class="legend" style="margin:10px 0">${STAGES.map(s=>`<span style="--c:${sc(s.id)}">${esc(s.name)}</span>`).join('')}<span class="dash">Task due date</span></div>
      <div class="grid">${['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d=>`<div class="dowh">${d}</div>`).join('')}${cells}</div>
      <div class="agenda">${agenda.map(x=>x.h).join('')||'<div class="note">Nothing dated this month.</div>'}</div>`;
  }
  const newBoard=main.querySelector('.board');if(newBoard)newBoard.scrollLeft=sl;
}

/* ---------- drawer pieces ---------- */
// Wraps a block's body in the same collapsible <details>/<summary> markup
// already used for the Lighting/Audio/Staging/Deco/Rider checklists, so
// every major section of a card - which keeps growing - can be hidden by
// whoever doesn't need it right now. openSecs (shared, id-keyed) remembers
// open/closed state across re-renders exactly like it already does for
// those checklists; the toggle listener near the bottom of the file is
// already generic over any data-secid, so no new wiring is needed there.
// `c` (optional - omitted for the Team/Account drawer's own collapsibles,
// which can't be @mentioned in) lets this check whether the current user
// has an unseen mention flagged for this section: if so, force it open
// (even if openSecs says otherwise) and show a red "!" badge - then clear
// the flag immediately, since forcing it open IS this card showing them
// the mention. The badge is still rendered from the flag's state *before*
// clearing, so this render is the one they actually see it on.
// `hasContent`: true if this section has anything filled in at all -
// shows a small accent-colored dot in the summary, a step up from the
// existing muted count text (which several sections - Run of show,
// Security, Hospitality - don't even have a meaningful number for) but
// deliberately quieter than the red mention-flag badge below, so the two
// stay visually distinct: red "!" = you were tagged (go look now), dot =
// this section isn't empty (worth a glance, no urgency).
function collapsible(id,title,count,bodyHtml,c,hasContent){
  let flagged=false;
  if(c&&myEmail&&c.mentionFlags[myEmail]&&c.mentionFlags[myEmail].includes(id)){
    flagged=true;
    c.mentionFlags[myEmail]=c.mentionFlags[myEmail].filter(x=>x!==id);
    openSecs.add(id);
    save(open.k,open.id);
  }
  return `<details class="sec" data-secid="${id}" ${(openSecs.has(id)||flagged)?'open':''}>
    <summary><strong>${title}</strong>${flagged?'<span class="mention-flag" title="You were tagged here">!</span>':(hasContent?'<span class="has-content-dot" title="This section has information filled in"></span>':'')}${count!=null?`<span class="count">${esc(String(count))}</span>`:''}</summary>
    <div class="secbody">${bodyHtml}</div></details>`;
}
function rosBlock(s){
  const rows=s.runOfShow,admin=isAdmin();
  return collapsible('ros','Run of show',null,`
    <div class="ros">${rows.map((r,i)=>`<div class="rosrow"><input type="text" class="roslabel" data-ros="${i}" data-rosf="label" value="${esc(r.label)}" placeholder="Label" aria-label="Line item label"><input type="text" class="rosvalue" data-ros="${i}" data-rosf="value" value="${esc(r.value)}" placeholder="Fill in" aria-label="${esc(r.label)||'Value'}">${admin?`<button type="button" class="x" data-act="del-ros" data-i="${i}" aria-label="Remove ${esc(r.label)||'line'}">&times;</button>`:''}</div>`).join('')}</div>
    <div class="add"><input type="text" id="add-ros" placeholder="Add a line (e.g. Load-in) and press Enter" aria-label="Add a run of show line"></div>`,s,rows.some(r=>r.value&&r.value.trim()));
}
function securityBlock(s){
  const sec=s.security;
  const f=(key,label,ph)=>`<label class="f wide">${label}<textarea data-sf="${key}" placeholder="${ph||''}" aria-label="${label}">${esc(sec[key])}</textarea></label>`;
  return collapsible('security','Security &amp; EMS',null,`
    <div class="fields">
      ${f('outsideSecurity','Outside security requests')}
      ${f('entryRequirements','Venue entry requirements')}
      ${f('riderSecurity','Rider security requests')}
      ${f('parkingClosures','Street parking / bus closures')}
      ${f('metalDetector','Metal detector requirements')}
      ${f('staffNames','Security staff working this event','One name per line')}
      <label class="f">EMS company<input type="text" data-sf="emsCompany" value="${esc(sec.emsCompany)}"></label>
      <label class="f" style="display:flex;align-items:center;gap:8px;padding-top:22px"><input type="checkbox" data-sf="emsConfirmed" ${sec.emsConfirmed?'checked':''} style="width:18px;height:18px;flex:none"> EMS scheduling confirmed</label>
    </div>`,s,SECURITY_TEXT_FIELDS.some(k=>sec[k]&&sec[k].trim())||sec.emsConfirmed);
}
function hospitalityBlock(s){
  const h=s.hospitality;
  const f=(key,label,ph)=>`<label class="f wide">${label}<textarea data-hf="${key}" placeholder="${ph||''}" aria-label="${label}">${esc(h[key])}</textarea></label>`;
  return collapsible('hospitality','Hospitality',null,`
    <div class="fields">
      ${f('greenRoom','Green room requirements')}
      ${f('rider','Hospitality rider','Catering, drinks, specific brand requests, etc.')}
      ${f('food','Food / catering')}
      ${f('lodging','Lodging')}
      ${f('transportation','Transportation')}
    </div>`,s,HOSPITALITY_FIELDS.some(k=>h[k]&&h[k].trim()));
}
// Not a collapsible <details> like the other blocks - always open, with
// a bigger input area and a bolder heading, per request: comments are
// frequent, short-lived team chatter, not the kind of thing that should
// need an extra click to even see is happening. Since there's no
// collapse/expand step for collapsible() to hook the mention-flag clear
// onto, this replicates that same check-and-clear directly - opening the
// card at all already shows every comment, same reasoning as the 'main'
// pseudo-section's badge in renderDrawer().
function commentBlock(c){
  let flagged=false;
  if(myEmail&&c.mentionFlags[myEmail]&&c.mentionFlags[myEmail].includes('comments')){
    flagged=true;
    c.mentionFlags[myEmail]=c.mentionFlags[myEmail].filter(x=>x!=='comments');
    save(open.k,open.id);
  }
  const list=c.comments;
  const rows=list.map((x,i)=>`<div class="comment"><div class="cmeta"><b>${esc(x.name||x.author||'Someone')}</b><small>${new Date(x.at||Date.now()).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</small>${myEmail&&x.author===myEmail?`<button type="button" class="x" data-act="del-comment" data-i="${i}" aria-label="Delete your comment">&times;</button>`:''}</div><p class="ctext">${esc(x.text)}</p></div>`).join('');
  return `<div class="block comments-block"><div class="bhead"><strong>Comments</strong>${flagged?'<span class="mention-flag" title="You were tagged here">!</span>':''}<span class="hint">${list.length}</span></div>
    <div class="comments">${rows||'<p class="hint">No comments yet. Leave updates, call-outs or anything the team should know here.</p>'}</div>
    <div class="crow"><textarea id="comment-in" rows="5" placeholder="Leave an update or call-out for the team" aria-label="Add a comment"></textarea><button type="button" class="btn small primary" data-act="add-comment">Post</button></div>
    <p class="hint">Visible to everyone on the board. Ctrl/Cmd+Enter to post.</p></div>`;
}
// Internally still called "waiting" (c.waiting, data-wait-*, #wait-in,
// the 'waiting' section id, openWaits()/waitsMe()) regardless of kind -
// renaming the stored field/ids would mean migrating every existing
// card's data and every reference in api.php/mailer.php for a purely
// cosmetic change. Only the UI label and hint text differ: for events
// this doubles as the event's assignment list (shown by name on the
// card front - see pills()), so it's labeled "Assigned to"; for tasks it
// keeps meaning what it always has (people waiting on task-related
// info), which is a different concept from a task's existing single
// t.assignee field, so "Waiting on" stays correct there.
function waitBlock(c,kind){
  const w=c.waiting,admin=isAdmin();
  const isShow=kind==='show';
  const title=isShow?'Assigned to':'Waiting on';
  const hint=isShow
    ?`Type @ and pick someone to assign them to this event. They see it on the board and under "Waiting on me"${mailOn?', and get an email':''}. Tick it off once they're no longer needed.`
    :`Type @ and pick someone, then what you need. They see it under "Waiting on me"${mailOn?' and get an email':''}. Tick it when they've answered.`;
  return collapsible('waiting',title,openWaits(c).length,`
    ${w.map((x,i)=>{const nm=personName(x.email);return `<div class="wait${x.done?' done':''}${!x.done&&myEmail&&x.email===myEmail?' mine':''}"><input type="checkbox" id="w-${i}" data-wait-done="${i}" ${x.done?'checked':''} aria-label="Mark as answered"><div class="wtxt"><span><span class="em">@${esc(x.email)}</span> ${esc(x.what)}</span><small>${nm!==x.email?esc(nm)+' · ':''}added ${new Date(x.at||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric'})}${x.done?' · answered':''}</small></div>${admin?`<button type="button" class="x" data-act="del-wait" data-i="${i}" aria-label="Remove">&times;</button>`:''}</div>`}).join('')}
    <input type="text" id="wait-in" autocomplete="off" placeholder="@name what you need from them" aria-label="Who you are waiting on, and what for">
    <p class="hint">${hint}</p>`,c,w.length>0);
}
function linkSub(r){
  if(r.k==='task')return `${tcol(r.c.col).name} · ${r.c.assignee?personName(r.c.assignee):'Unassigned'}`;
  return [r.c.date?parseDate(r.c.date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Date TBD',r.c.rooms.join(', '),stageOf(r.c.stage).name].filter(Boolean).join(' · ');
}
function linkBlock(c){
  const ls=liveLinks(c).map(find).sort((a,b)=>String(b.c.date||b.c.due||'').localeCompare(String(a.c.date||a.c.due||''))),admin=isAdmin();
  return collapsible('links','Linked cards',ls.length,`
    ${ls.map(r=>`<div class="lrow"><button type="button" class="lnk" data-act="go" data-go="${esc(r.id)}" style="--c:${r.k==='task'?tcol(r.c.col).c:sc(r.c.stage)}"><span class="tag">${r.k==='task'?'Task':'Event'}</span><span class="lt">${esc(r.c.title||'Untitled')}</span><small>${esc(linkSub(r))}</small></button>${admin?`<button type="button" class="x" data-act="unlink" data-go="${esc(r.id)}" aria-label="Unlink ${esc(r.c.title)}">&times;</button>`:''}</div>`).join('')}
    <div class="mention"><input type="text" id="link-in" autocomplete="off" placeholder="Search past events and tasks to link" aria-label="Search cards to link"><div class="sugg" id="link-res" hidden></div></div>
    <p class="hint">Link last year's version of an event, or the build task behind it, so its notes and files are one click away.</p>`,c,ls.length>0);
}
function fileRow(f,i){
  const isImg=/^image\//.test(f.type||'');const ext=(f.name||'').split('.').pop().slice(0,4).toUpperCase();
  return `<div class="file">${isImg?`<img src="/_blob/${esc(f.id)}" alt="">`:`<span class="ico">${esc(ext)}</span>`}<a href="/_blob/${esc(f.id)}" target="_blank" rel="noopener">${esc(f.name)}</a><span class="tag">${esc(f.tag||'General')}</span><small>${Math.max(1,Math.round((f.size||0)/1024))} KB</small>${isAdmin()?`<button type="button" class="x" data-act="del-file" data-i="${i}" aria-label="Remove ${esc(f.name)}">&times;</button>`:''}</div>`;
}
function filesBlock(c){
  const files=c.files.map((f,i)=>fileRow(f,i)).join('');
  const canUp=!!(assets&&db);
  return collapsible('files','Files',c.files.length,`
    <div class="files">${files||'<p class="hint">No files yet. Add riders, stage plots, drawings, input lists or screenshots.</p>'}</div>
    ${canUp?`<div class="uprow"><label for="up-tag" class="hint">File is for</label><select id="up-tag">${FILE_TAGS.map(t=>`<option ${open.k==='task'&&t==='Fabrication'?'selected':''}>${t}</option>`).join('')}</select><button type="button" class="btn small" data-act="pick">Upload files</button><input type="file" id="up-file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.md,.mp4"></div><p class="hint">PDFs, images, text and MP4, up to 20 MB each. Save Word files as PDF first.</p>`
          :`<p class="hint">Uploads are not available right now.</p>`}`,c,c.files.length>0);
}
function floorplanBlock(c){
  const rows=c.files.map((f,i)=>({f,i})).filter(x=>(x.f.tag||'General')==='Floorplan');
  const canUp=!!(assets&&db);
  return collapsible('floorplan','Floorplan',rows.length,`
    <div class="files">${rows.map(x=>fileRow(x.f,x.i)).join('')||'<p class="hint">No floorplan uploaded yet.</p>'}</div>
    ${canUp?`<button type="button" class="btn small" data-act="pick-floorplan">Upload floorplan</button><input type="file" id="up-floorplan" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.gif,.webp">`
          :`<p class="hint">Uploads are not available right now.</p>`}`,c,rows.length>0);
}
function vendorsBlock(c){
  const rows=c.vendors,admin=isAdmin();
  return collapsible('vendors','Vendors',rows.length,`
    <div class="ros">${rows.map((v,i)=>`<div class="rosrow"><input type="text" class="roslabel" data-vendor="${i}" data-vf="name" value="${esc(v.name)}" placeholder="Vendor name" aria-label="Vendor name"><input type="text" class="rosvalue" data-vendor="${i}" data-vf="providing" value="${esc(v.providing)}" placeholder="Providing" aria-label="What they're providing"><input type="text" class="rosvalue" data-vendor="${i}" data-vf="contact" value="${esc(v.contact)}" placeholder="Contact" aria-label="Contact">${admin?`<button type="button" class="x" data-act="del-vendor" data-i="${i}" aria-label="Remove ${esc(v.name)||'vendor'}">&times;</button>`:''}</div>`).join('')}</div>
    <div class="add"><input type="text" id="add-vendor" placeholder="Add a vendor name and press Enter" aria-label="Add a vendor"></div>`,c,rows.length>0);
}
const SECURITY_LABELS={outsideSecurity:'Outside security requests',entryRequirements:'Venue entry requirements',riderSecurity:'Rider security requests',parkingClosures:'Street parking / bus closures',metalDetector:'Metal detector requirements',staffNames:'Security staff working this event',emsCompany:'EMS company'};
// Builds {title, sections:[{title,rows:[[label,value],...]}]} for the
// printable summary - only fields that actually have something in them
// (every row here is pre-filtered to non-empty) show up, so a mostly-
// empty card produces a short, honest summary rather than a form full of
// blanks. Internal/operational stuff (Waiting on, Linked cards, Comments)
// is deliberately left out - this is meant to go to someone outside the
// day-to-day board, not read like the app itself.
function buildSummarySections(c,kind){
  const add=(sections,title,pairs)=>{
    const rows=pairs.filter(([,v])=>v!=null&&String(v).trim()!=='');
    if(rows.length)sections.push({title,rows});
  };
  const sections=[];
  if(kind==='show'){
    const d=c.date?parseDate(c.date):null;
    add(sections,'Event',[
      ['Date',d?d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):''],
      ['Doors',c.doors?fmtTime(c.doors):''],
      ['Rooms',c.rooms&&c.rooms.length?roomsLabel(c.rooms):''],
      ['Status',stageOf(c.stage).name],
      ['Ages allowed',c.ageGroup],
      ['Headliner',c.headliner],
      ['Opening artists',c.openers],
      ['Agent / contact',c.contact],
      ['Booking notes',c.notes],
    ]);
    add(sections,'Crew',LEAD_ROLES.map(r=>{
      const v=c.leads[r.id];
      if(!v)return [r.label,''];
      if(v===LEAD_OUTSIDE){const o=c.leadsOutside[r.id];return [r.label,[o.name,o.contact].filter(Boolean).join(' - ')||'Outside / touring']}
      return [r.label,personName(v)];
    }));
    const rosRows=c.runOfShow.filter(r=>r.value&&r.value.trim()).map(r=>[r.label||'Line item',r.value]);
    if(rosRows.length)sections.push({title:'Run of show',rows:rosRows});
    add(sections,'Security & EMS',[
      ...Object.keys(SECURITY_LABELS).map(k=>[SECURITY_LABELS[k],c.security[k]]),
      ['EMS scheduling confirmed',c.security.emsConfirmed?'Yes':''],
    ]);
    add(sections,'Hospitality',[
      ['Green room requirements',c.hospitality.greenRoom],
      ['Hospitality rider',c.hospitality.rider],
      ['Food / catering',c.hospitality.food],
      ['Lodging',c.hospitality.lodging],
      ['Transportation',c.hospitality.transportation],
    ]);
    SECTIONS.forEach(x=>{
      const sec=c.sections[x.id];
      const rows=[];
      sec.items.forEach(it=>rows.push([it.d?'✓ Done':'○ Open',it.t]));
      if(sec.lead)rows.push(['Lead tech',personName(sec.lead)]);
      if(sec.support)rows.push(['Support tech',personName(sec.support)]);
      if(x.id==='audio'){
        const outside=[sec.outsideA1&&'A1',sec.outsideFOH&&'FOH',sec.outsideMonitor&&'Monitor'].filter(Boolean);
        if(outside.length)rows.push(['Outside/touring crew',outside.join(', ')]);
      }
      if(x.id==='lighting'){
        if(sec.vj)rows.push(['VJ',sec.vj+(sec.vjOutside?' (outside/non-house)':'')]);
        const outside=[sec.outsideLead&&'Lead',sec.outsideSupport&&'Support'].filter(Boolean);
        if(outside.length)rows.push(['Outside/touring crew',outside.join(', ')]);
      }
      if(sec.rental)rows.push(['Rental requirements',sec.rental]);
      if(sec.riderDetails)rows.push(['Tech rider details',sec.riderDetails]);
      if(sec.contacts)rows.push(['Contacts',sec.contacts]);
      if(sec.notes)rows.push(['Notes',sec.notes]);
      if(rows.length)sections.push({title:x.name,rows});
    });
    if(c.vendors.length)sections.push({title:'Vendors',rows:c.vendors.filter(v=>v.name).map(v=>[v.name,[v.providing,v.contact].filter(Boolean).join(' · ')])});
    if(c.files.length)sections.push({title:'Attached documents',rows:[['Files',c.files.map(f=>f.name).join(', ')]]});
  }else{
    add(sections,'Task',[
      ['Status',tcol(c.col).name],
      ['Assigned to',c.assignee?personName(c.assignee):''],
      ['Due',c.due?fmtDate(c.due):''],
      ['Room',c.room],
      ['Notes',c.notes],
    ]);
    if(c.items.length)sections.push({title:'Steps',rows:c.items.map(it=>[it.d?'✓ Done':'○ Open',it.t])});
    if(c.files.length)sections.push({title:'Attached documents',rows:[['Files',c.files.map(f=>f.name).join(', ')]]});
  }
  return sections;
}
function summaryDocument(c,kind){
  const title=c.title||(kind==='show'?'Untitled event':'Untitled task');
  const sections=buildSummarySections(c,kind);
  const body=sections.map(s=>`<section><h2>${esc(s.title)}</h2><table>${s.rows.map(([l,v])=>`<tr><th>${esc(l)}</th><td>${esc(v).replace(/\n/g,'<br>')}</td></tr>`).join('')}</table></section>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} — summary</title><style>
    body{font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.5}
    h1{font-family:Arial,sans-serif;font-size:26px;margin:0 0 4px}
    .sub{color:#555;font-size:13px;margin:0 0 28px}
    h2{font-family:Arial,sans-serif;font-size:15px;text-transform:uppercase;letter-spacing:.04em;color:#444;border-bottom:1px solid #ccc;padding-bottom:4px;margin:26px 0 8px}
    section:first-of-type h2{margin-top:0}
    table{width:100%;border-collapse:collapse}
    tr{border-bottom:1px solid #eee}
    th{text-align:left;font-weight:600;vertical-align:top;width:34%;padding:6px 14px 6px 0;font-size:13px}
    td{padding:6px 0;font-size:14px}
    .noprint{margin:28px 0 0}
    @media print{.noprint{display:none}}
  </style></head><body>
    <h1>${esc(title)}</h1>
    <p class="sub">Event Board summary &middot; generated ${new Date().toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}</p>
    ${body||'<p>Nothing filled in on this card yet.</p>'}
    <p class="noprint"><button onclick="print()" style="font:inherit;padding:8px 16px;cursor:pointer">Print / save as PDF</button></p>
  </body></html>`;
}
function printSummary(c,kind){
  const win=window.open('','_blank');
  if(!win){toast('Allow pop-ups for this site to print or download the summary.');return}
  win.document.write(summaryDocument(c,kind));
  win.document.close();
}
function footBlock(word){
  if(!isAdmin())return `<div class="dfoot"><span class="hint">Changes save as you go. Ask an admin to delete this ${word}.</span></div>`;
  return `<div class="dfoot">${confirmDel?`<span>Delete this ${word} and its files for good?</span><span><button type="button" class="btn small danger" data-act="del-yes">Delete ${word}</button> <button type="button" class="btn small" data-act="del-no">Keep it</button></span>`
    :`<button type="button" class="btn small danger" data-act="del-ask">Delete ${word}</button><span class="hint">Changes save as you go.</span>`}</div>`;
}
function checklist(sec,items,label){
  return `${items.map((it,i)=>`<div class="item${it.d?' done':''}"><input type="checkbox" id="c-${sec}-${i}" data-sec="${sec}" data-i="${i}" ${it.d?'checked':''} aria-label="Done: ${esc(it.t)}"><input type="text" id="t-${sec}-${i}" data-sec="${sec}" data-i="${i}" value="${esc(it.t)}" aria-label="Checklist item">${isAdmin()?`<button type="button" class="x" data-act="del-item" data-sec="${sec}" data-i="${i}" aria-label="Remove item">&times;</button>`:''}</div>`).join('')}
    <div class="add"><input type="text" id="add-${sec}" data-add="${sec}" placeholder="${label}" aria-label="${label}"></div>`;
}
// Extra fields for a non-rider department section (lead/support techs,
// rental requirements, tech rider details, contacts), rendered below that
// department's existing checklist+notes inside its own collapsible <details>.
function deptExtra(s,x){
  if(x.id==='rider')return '';
  const sec=s.sections[x.id],ppl=people();
  const withExtra=email=>email&&!ppl.some(p=>p.email===email)?[...ppl,{email,name:email}]:ppl;
  const roleSel=(role,label)=>`<label class="f">${label}<select data-dept="${x.id}" data-deptf="${role}" aria-label="${x.name} ${label}"><option value="">Unassigned</option>${withExtra(sec[role]).map(p=>`<option value="${esc(p.email)}" ${p.email===sec[role]?'selected':''}>${esc(p.name||p.email)}</option>`).join('')}</select></label>`;
  // Outside-tech checkboxes: a specific position being covered by an
  // outside/touring crew member instead of (not replacing) house staff
  // above. Audio and Lighting each have their own set; Staging and Deco
  // don't get any extra fields beyond the common block below.
  const chk=(role,label)=>`<label class="roomchk"><input type="checkbox" data-dept="${x.id}" data-deptf="${role}" ${sec[role]?'checked':''}> ${label}</label>`;
  let extra='';
  if(x.id==='audio'){
    extra=`<div class="roomset" style="padding-top:2px">${chk('outsideA1','Outside A1')}${chk('outsideFOH','Outside FOH')}${chk('outsideMonitor','Outside Monitor')}</div>`;
  }else if(x.id==='lighting'){
    extra=`<div class="fields" style="margin-top:4px"><label class="f wide">VJ<input type="text" data-dept="${x.id}" data-deptf="vj" value="${esc(sec.vj)}" placeholder="VJ name or info"></label></div>
      <div class="roomset" style="padding-top:2px">${chk('vjOutside','VJ is outside/non-house')}${chk('outsideLead','Outside Lead')}${chk('outsideSupport','Outside Support')}</div>`;
  }
  return `<div class="fields" style="margin-top:4px">
      ${roleSel('lead','Lead tech')}${roleSel('support','Support tech')}
      <label class="f wide">Rental requirements<textarea data-dept="${x.id}" data-deptf="rental" aria-label="${x.name} rental requirements">${esc(sec.rental)}</textarea></label>
      <label class="f wide">Tech rider details<textarea data-dept="${x.id}" data-deptf="riderDetails" aria-label="${x.name} tech rider details">${esc(sec.riderDetails)}</textarea></label>
      <label class="f wide">Contacts<textarea data-dept="${x.id}" data-deptf="contacts" aria-label="${x.name} contacts">${esc(sec.contacts)}</textarea></label>
    </div>${extra}`;
}
// A single poster image at the top of the card. The container uses the
// browser's native CSS resize handle (same vertical-drag affordance as
// this app's textareas) rather than a custom drag implementation; a
// ResizeObserver set up in renderDrawer() persists the resulting height.
function posterBlock(s){
  const canUp=!!(assets&&db);
  if(s.poster){
    return `<div class="poster" style="height:${s.posterHeight}px"><img src="/_blob/${esc(s.poster.id)}" alt="Event poster"><div class="posterbar">${canUp?`<button type="button" class="btn small" data-act="pick-poster">Replace</button>`:''}${isAdmin()?`<button type="button" class="x" data-act="del-poster" aria-label="Remove poster">&times;</button>`:''}</div></div>
      ${canUp?'<input type="file" id="up-poster" hidden accept="image/png,image/jpeg,image/gif,image/webp">':''}`;
  }
  return canUp?`<div class="posteradd"><button type="button" class="btn small" data-act="pick-poster">+ Add event poster image</button></div><input type="file" id="up-poster" hidden accept="image/png,image/jpeg,image/gif,image/webp">`:'';
}
function eventBody(s){
  const ppl=people();
  const withExtra=email=>email&&!ppl.some(p=>p.email===email)?[...ppl,{email,name:email}]:ppl;
  const leadSel=(role,label)=>{
    const val=s.leads[role],isOutside=val===LEAD_OUTSIDE;
    const list=(val&&!isOutside)?withExtra(val):ppl;
    const sel=`<label class="f">${label}<select data-lead="${role}" aria-label="${label}"><option value="">Unassigned</option><option value="${LEAD_OUTSIDE}" ${isOutside?'selected':''}>Outside / touring</option>${list.map(p=>`<option value="${esc(p.email)}" ${p.email===val?'selected':''}>${esc(p.name||p.email)}</option>`).join('')}</select></label>`;
    if(!isOutside)return sel;
    const o=s.leadsOutside[role];
    return sel+`<label class="f">${label} name<input type="text" data-leadout="${role}" data-leadoutf="name" value="${esc(o.name)}" placeholder="Name" aria-label="${label} name"></label><label class="f">${label} contact<input type="text" data-leadout="${role}" data-leadoutf="contact" value="${esc(o.contact)}" placeholder="Phone or email" aria-label="${label} contact"></label>`;
  };
  const secs=SECTIONS.map(x=>{const c=s.sections[x.id],p=prog(s,x.id);
    // Same flag-check/clear/force-open as collapsible() (see its comment)
    // - these department sections build their own <details> markup
    // directly rather than going through that helper, since they also
    // need the LX/AUD/etc abbreviation badge and checklist-progress
    // styling collapsible() doesn't know about.
    let flagged=false;
    if(myEmail&&s.mentionFlags[myEmail]&&s.mentionFlags[myEmail].includes(x.id)){
      flagged=true;s.mentionFlags[myEmail]=s.mentionFlags[myEmail].filter(id=>id!==x.id);openSecs.add(x.id);save(open.k,open.id);
    }
    // The checklist's own done/total count already signals progress once
    // any boxes are checked, but notes/rental/rider/contacts (and the
    // outside-crew/VJ fields) can be filled in with the checklist still
    // sitting at 0 - this dot covers that gap, same meaning as everywhere
    // else: "there's something here," not tied to checklist completion.
    const hasExtra=!!(c.notes.trim()||c.lead||c.support||(c.rental&&c.rental.trim())||(c.riderDetails&&c.riderDetails.trim())||(c.contacts&&c.contacts.trim())||c.vj||c.outsideA1||c.outsideFOH||c.outsideMonitor||c.outsideLead||c.outsideSupport);
    return `<details class="sec${p.total&&p.done===p.total?' full':''}" data-secid="${x.id}" ${(openSecs.has(x.id)||flagged)?'open':''}>
      <summary><span class="abbr">${x.abbr}</span><strong>${x.name}</strong>${flagged?'<span class="mention-flag" title="You were tagged here">!</span>':(!flagged&&(p.done>0||hasExtra)?'<span class="has-content-dot" title="This section has information filled in"></span>':'')}<span class="count">${p.done}/${p.total}</span></summary>
      <div class="secbody">${checklist(x.id,c.items,'Add a requirement and press Enter')}
        <div class="sublabel">${x.id==='rider'?'Rider notes and conflicts':x.name+' requirements and notes'}</div>
        <textarea id="n-${x.id}" data-sec="${x.id}" data-k="notes" aria-label="${esc(x.name)} notes">${esc(c.notes)}</textarea>${deptExtra(s,x)}</div></details>`}).join('');
  const o=others(s);
  // JIRA-style split: a wider main column (title, free-text content, every
  // collapsible block, comments, and - at the very bottom, per request -
  // Assigned to) plus a narrower sidebar on the right (the structured
  // metadata: stage/rooms/hold/date/doors/ages and the crew-role
  // dropdowns). See .dgrid/.dmain/.dside in style.css - collapses to a
  // single stacked column below 760px.
  return `${posterBlock(s)}<input class="title-in" id="f-title" data-f="title" value="${esc(s.title)}" placeholder="Artist or event name" aria-label="Artist or event name">
    ${o.length?`<div class="note${clash(s)?' bad':''}"><span><strong>${clash(s)?'Double-booked.':'Same room, same date:'}</strong> ${o.map(x=>esc(x.title||'Untitled event')+' ('+(x.stage==='hold'?HOLDS[x.hold]:esc(stageOf(x.stage).name))+')').join(', ')} ${clash(s)?'is also locked in for':'also has'} ${esc(roomsLabel(s.rooms))} on this date.</span></div>`:''}
    <div class="dgrid">
      <div class="dmain">
        <div class="fields">
          <label class="f wide">Headliner artist<input type="text" data-f="headliner" value="${esc(s.headliner)}" placeholder="Who's headlining"></label>
          <label class="f wide">Opening artists<textarea data-f="openers" placeholder="One per line" aria-label="Opening artists">${esc(s.openers)}</textarea></label>
          <label class="f wide">Agent or contact<input type="text" id="f-contact" data-f="contact" value="${esc(s.contact)}" placeholder="Who we're dealing with"></label>
          <label class="f wide">Booking notes<textarea id="f-notes" data-f="notes" placeholder="Deal terms, ticketing, anything the team should know">${esc(s.notes)}</textarea></label>
        </div>
        ${rosBlock(s)}${securityBlock(s)}${hospitalityBlock(s)}${secs}${vendorsBlock(s)}${floorplanBlock(s)}${linkBlock(s)}${filesBlock(s)}${commentBlock(s)}${waitBlock(s,'show')}
      </div>
      <div class="dside">
        <div class="fields">
          <label class="f">Stage<select id="f-stage" data-f="stage">${STAGES.map(x=>`<option value="${x.id}" ${x.id===stageOf(s.stage).id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
          <div class="f wide"><span class="sublabel" style="margin-top:0">Rooms (pick any that apply)</span>
            <div class="roomset">${ROOMS.map(r=>`<label class="roomchk"><input type="checkbox" data-room-pick="${r.id}" ${s.rooms.includes(r.id)?'checked':''}> ${r.id}</label>`).join('')}</div></div>
          ${s.stage==='hold'?`<label class="f">Hold rank<select id="f-hold" data-f="hold">${[1,2,3].map(n=>`<option value="${n}" ${+s.hold===n?'selected':''}>${HOLDS[n]}</option>`).join('')}</select></label>`:''}
          <label class="f">Event date<input type="date" id="f-date" data-f="date" value="${esc(s.date)}"></label>
          <label class="f">Doors<input type="time" id="f-doors" data-f="doors" value="${esc(s.doors)}"></label>
          <label class="f">Ages allowed<select data-f="ageGroup" aria-label="Ages allowed"><option value="">Not set</option>${AGE_GROUPS.map(a=>`<option ${s.ageGroup===a?'selected':''}>${a}</option>`).join('')}</select></label>
          ${LEAD_ROLES.map(r=>leadSel(r.id,r.label)).join('')}
        </div>
      </div>
    </div>
    <div class="row"><button type="button" class="btn small" data-act="print-summary">Print / download summary</button></div>
    ${footBlock('event')}`;
}
function taskBody(t){
  const col=tcol(t.col),list=colTasks(t.col),n=list.indexOf(t)+1;
  const ppl=people();if(t.assignee&&!ppl.some(p=>p.email===t.assignee))ppl.push({email:t.assignee,name:t.assignee});
  let pri='';
  if(col.ranked)pri=`<div class="bhead"><strong>Priority #${n} of ${list.length} in ${col.name}</strong></div><div class="row">
      <button type="button" class="btn small" data-act="pri-top" ${n===1?'disabled':''}>Move to top</button>
      <button type="button" class="btn small" data-act="pri-up" ${n===1?'disabled':''}>Up one</button>
      <button type="button" class="btn small" data-act="pri-down" ${n===list.length?'disabled':''}>Down one</button>
      <button type="button" class="btn small" data-act="pri-backlog">Send to backlog</button></div>`;
  else if(t.col==='backlog')pri=`<strong>In the backlog</strong><p class="hint">Parked and not scheduled. Move it to Up next when it's time to work on it.</p><div class="row"><button type="button" class="btn small" data-act="pri-next">Move to Up next</button></div>`;
  else pri=`<strong>Done</strong><p class="hint">Finished${t.doneAt?' on '+new Date(t.doneAt).toLocaleDateString('en-US',{month:'short',day:'numeric'}):''}.</p><div class="row"><button type="button" class="btn small" data-act="pri-next">Reopen in Up next</button></div>`;
  return `<input class="title-in" id="f-title" data-f="title" value="${esc(t.title)}" placeholder="What needs doing" aria-label="Task name">
    <div class="dgrid">
      <div class="dmain">
        <div class="fields">
          <label class="f wide">Notes<textarea id="f-notes" data-f="notes" placeholder="Sizes, materials, where it's stored, anything the crew needs">${esc(t.notes)}</textarea></label>
        </div>
        <div class="block">${pri}</div>
        ${waitBlock(t,'task')}
        ${collapsible('steps','Steps',t.items.filter(i=>i.d).length+'/'+t.items.length,checklist('__steps',t.items,'Add a step and press Enter'),t,t.items.length>0)}
        ${linkBlock(t)}${filesBlock(t)}${commentBlock(t)}
      </div>
      <div class="dside">
        <div class="fields">
          <label class="f">Column<select id="f-col" data-f="col">${TCOLS.map(x=>`<option value="${x.id}" ${x.id===t.col?'selected':''}>${x.name}</option>`).join('')}</select></label>
          <label class="f">Assigned to<select id="f-assignee" data-f="assignee"><option value="">Unassigned</option>${ppl.map(p=>`<option value="${esc(p.email)}" ${p.email===t.assignee?'selected':''}>${esc(p.name||p.email)}</option>`).join('')}</select></label>
          <label class="f">Due date<input type="date" id="f-due" data-f="due" value="${esc(t.due)}"></label>
          <label class="f">Room<select id="f-room" data-f="room"><option value="">Not tied to a room</option>${ROOMS.map(r=>`<option ${r.id===t.room?'selected':''}>${r.id}</option>`).join('')}</select></label>
          ${ppl.length>1?'':'<p class="hint">Add fabricators and crew under <button type="button" class="btn small" data-act="team">Team</button> to assign tasks to them.</p>'}
        </div>
      </div>
    </div>
    <div class="row"><button type="button" class="btn small" data-act="print-summary">Print / download summary</button></div>
    ${footBlock('task')}`;
}
function feedbackBody(){
  return `<div class="block"><p class="hint">Report a bug, request something, or just leave a note — this goes straight to the board's maintainer.</p>
    <textarea id="fb-message" rows="6" placeholder="What's going on?" aria-label="Feedback message"></textarea>
    <div class="row"><button type="button" class="btn primary" data-act="feedback-send">Send</button></div></div>`;
}
function teamBody(){
  return `${accountBlock()}${loginsBlock()}
    <div class="block"><strong>Crew</strong><p class="hint">Fabricators, techs and others you assign tasks to or @ on cards, including people without a login. Everyone with a login is included automatically.</p>
      ${team.map((p,i)=>`<div class="prow"><input type="text" id="tm-n-${i}" data-team="${i}" data-tf="name" value="${esc(p.name)}" placeholder="Name" aria-label="Name"><input type="email" id="tm-e-${i}" data-team="${i}" data-tf="email" value="${esc(p.email)}" placeholder="Email" aria-label="Email"><input type="text" class="role" id="tm-r-${i}" data-team="${i}" data-tf="role" value="${esc(p.role)}" placeholder="Role" aria-label="Role"><button type="button" class="x" data-act="del-person" data-i="${i}" aria-label="Remove ${esc(p.name||p.email)}">&times;</button></div>`).join('')||'<p class="hint">Nobody added yet.</p>'}
      <div class="sublabel">Add someone</div>
      <div class="prow"><input type="text" id="np-name" placeholder="Name" aria-label="New person's name"><input type="email" id="np-email" placeholder="Email" aria-label="New person's email"><input type="text" class="role" id="np-role" placeholder="Role, e.g. Fabricator" aria-label="New person's role"><button type="button" class="btn small primary" data-act="add-person">Add</button></div>
    </div>`;
}
function accountBlock(){
  return `<div class="block"><strong>Your account</strong>
    <label class="f">Name<input type="text" id="acct-name" value="${esc(me.name)}" autocomplete="name"></label>
    <label class="f">Email<input type="email" id="acct-email" value="${esc(me.email)}" readonly></label>
    <label class="f" style="display:flex;align-items:center;gap:8px;flex-direction:row"><input type="checkbox" id="acct-notify" ${me.notifyEmail?'checked':''} style="width:18px;height:18px;flex:none"> Email me when I'm tagged in a card${mailOn?'':' (email alerts are off for the whole board right now)'}</label>
    <div class="sublabel">Change password</div>
    <div class="prow"><input type="password" id="pw-cur" placeholder="Current password" autocomplete="current-password" aria-label="Current password"><input type="password" id="pw-new" placeholder="New password, 8+ characters" autocomplete="new-password" aria-label="New password"><span></span><button type="button" class="btn small" data-act="pw-change">Change</button></div>
    <div class="row"><button type="button" class="btn small" data-act="sign-out">Sign out</button></div></div>`;
}
function loginsBlock(){
  if(!me||me.role!=='admin')return '';
  return `<div class="block"><div class="bhead"><strong>Logins</strong><span class="hint">${users.length}</span></div>
    <p class="hint">Everyone who can sign in. Only admins see this.${mailOn?'':' Email alerts are off until email is set up on the server.'}</p>
    ${users.map(u=>`<div class="urow"><div class="wtxt"><span><b>${esc(u.name||u.email)}</b>${u.id===me.id?' (you)':''}</span><small>${esc(u.email)}</small></div>
      <select id="ur-${esc(u.id)}" data-urole="${esc(u.id)}" aria-label="Role for ${esc(u.name||u.email)}"><option value="member" ${u.role!=='admin'?'selected':''}>Member</option><option value="admin" ${u.role==='admin'?'selected':''}>Admin</option></select>
      ${resetFor===u.id?`<input type="text" id="reset-pw" placeholder="New password" aria-label="New password"><label class="hint" style="display:flex;align-items:center;gap:4px;white-space:nowrap"><input type="checkbox" id="reset-invite" checked style="width:16px;height:16px"> Email it to them</label><button type="button" class="btn small primary" data-act="reset-save" data-uid="${esc(u.id)}">Save</button>`:`<button type="button" class="btn small" data-act="reset-ask" data-uid="${esc(u.id)}">Reset password</button>`}
      ${u.id===me.id?'':removeFor===u.id?`<button type="button" class="btn small danger" data-act="user-del-yes" data-uid="${esc(u.id)}">Remove login</button>`:`<button type="button" class="x" data-act="user-del" data-uid="${esc(u.id)}" aria-label="Remove ${esc(u.name||u.email)}">&times;</button>`}</div>`).join('')}
    <div class="sublabel">Add a login</div>
    <div class="prow"><input type="text" id="nu-name" placeholder="Name" aria-label="Name"><input type="email" id="nu-email" placeholder="Email" aria-label="Email"><input type="text" class="role" id="nu-pass" placeholder="Temporary password" aria-label="Temporary password"><button type="button" class="btn small primary" data-act="user-add">Add</button></div>
    <label class="hint" style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="nu-invite" checked style="width:16px;height:16px"> Email them a welcome message explaining how to sign in and what the board does</label>
    <p class="hint">If you don't email it, give them the temporary password yourself. They can change it under Team, Your account.</p>
    ${mailOn?'<div class="row"><button type="button" class="btn small" data-act="test-email">Send me a test email</button></div>':''}</div>`;
}
function renderDrawer(){
  const ov=$('#overlay');
  if(!open){ov.innerHTML='';syncHash();return}
  const keep=document.activeElement&&document.activeElement.id;
  const old=ov.querySelector('.dbody');const st=old?old.scrollTop:0;
  let head,body;
  if(open.k==='team'){head=`<div class="dhead" style="--c:var(--accent)"><span class="stage-dot"></span><p>Team and logins</p><button type="button" class="btn small" data-act="close">Close</button></div>`;body=teamBody()}
  else if(open.k==='feedback'){head=`<div class="dhead" style="--c:var(--accent)"><span class="stage-dot"></span><p>Feedback</p><button type="button" class="btn small" data-act="close">Close</button></div>`;body=feedbackBody()}
  else{
    const c=cur();if(!c){open=null;back=[];ov.innerHTML='';return}
    const prev=back.length?back[back.length-1]:null;const pr=prev&&prev.k!=='team'?find(prev.id):null;
    let color,status;
    if(open.k==='show'){let d=0,t=0;SECTIONS.forEach(x=>{const p=prog(c,x.id);d+=p.done;t+=p.total});color=sc(c.stage);status=`Event · ${esc(stageOf(c.stage).name)} · ${d} of ${t} checks done`}
    else{const col=tcol(c.col),n=colTasks(c.col).indexOf(c)+1;color=col.c;status=`Task · ${col.name}${col.ranked?' · #'+n:''}`}
    // The 'main' pseudo-section covers the always-visible top-of-card
    // fields (booking notes, headliner, etc. - nothing behind a <details>
    // to auto-expand). Opening the drawer at all already shows them, so
    // that's this flag's equivalent of collapsible()'s "they opened it."
    let mainFlagged=false;
    if(myEmail&&c.mentionFlags[myEmail]&&c.mentionFlags[myEmail].includes('main')){
      mainFlagged=true;c.mentionFlags[myEmail]=c.mentionFlags[myEmail].filter(x=>x!=='main');save(open.k,open.id);
    }
    head=`<div class="dhead" style="--c:${color}">${pr?`<button type="button" class="btn small" data-act="back" title="Back to ${esc(pr.c.title)}">&larr; Back</button>`:''}<span class="stage-dot"></span><p>${status}</p>${mainFlagged?'<span class="mention-flag" title="You were tagged in this card">!</span>':''}<button type="button" class="btn small" data-act="close">Close</button></div>`;
    body=open.k==='show'?eventBody(c):taskBody(c);
  }
  ov.innerHTML=`<div class="scrim" data-act="close"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Card details">${head}<div class="dbody">${body}</div><div class="sugg" id="global-mention-sugg" hidden></div></aside>`;
  ov.querySelector('.dbody').scrollTop=st;
  if(keep){const el=document.getElementById(keep);if(el)el.focus()}
  // Persists a drag-resize of the poster image (native CSS resize handle,
  // same as a textarea's) back onto the card. The element is replaced
  // wholesale on every re-render, so this has to be re-attached each time;
  // the old observer's target is gone from the DOM by then and it stops
  // firing on its own.
  const posterEl=ov.querySelector('.poster');
  if(posterEl&&typeof ResizeObserver!=='undefined'){
    new ResizeObserver(()=>{
      const c=cur();if(!c)return;const h=Math.round(posterEl.getBoundingClientRect().height);
      if(h>0&&h!==c.posterHeight){c.posterHeight=h;save(open.k,open.id)}
    }).observe(posterEl);
  }
  syncHash();
}
function syncHash(){const want=open&&open.k!=='team'?'#card-'+encodeURIComponent(open.id):'';if(location.hash!==want){try{history.replaceState(null,'',want||location.pathname+location.search)}catch(e){}}}
function openFromHash(){const m=location.hash.match(/^#card-(.+)$/);if(!m)return;let id;try{id=decodeURIComponent(m[1])}catch(e){return}const r=find(id);if(r&&!(open&&open.id===id))openCard(r.k,r.id,false)}
function openCard(k,id,push){if(push&&open&&open.k!=='team')back.push(open);else if(!push)back=[];open={k,id};confirmDel=false;renderDrawer();const b=$('#overlay .dbody');if(b&&!push)b.scrollTop=0}
function closeDrawer(){open=null;back=[];renderDrawer()}

/* ---------- mention + link pickers ---------- */
// One shared popup (appended once, in the HTML shell - see #overlay's
// markup) serves every mentionable text field in the drawer, positioned
// by JS under whichever field is focused, rather than giving each field
// its own dedicated suggestion box. Reuses the existing .sugg styling and
// the mousedown-preventDefault safeguard below (already in place for
// #wait-sugg/#link-res) that stops clicking a suggestion from blurring
// the field before the click registers.
let mentionCtx=null;
function findMentionToken(el){
  if(!el||!(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&el.type==='text')))return null;
  if(el.id==='link-in')return null; // has its own, different-purpose autocomplete
  const pos=el.selectionStart;if(pos==null)return null;
  const m=el.value.slice(0,pos).match(/@([A-Za-z][A-Za-z'-]*)$/);
  if(!m)return null;
  return {el,start:pos-m[1].length-1,end:pos,query:m[1]};
}
function mentionCandidates(query){
  const q=query.toLowerCase();
  return people().filter(p=>p.name&&p.name.trim().split(/\s+/)[0].toLowerCase().startsWith(q)).slice(0,6);
}
function updateMentionSugg(){
  const box=$('#global-mention-sugg');if(!box)return;
  const ctx=findMentionToken(document.activeElement);
  mentionCtx=ctx;
  if(!ctx){box.hidden=true;return}
  const list=mentionCandidates(ctx.query);
  box.innerHTML=list.map(p=>`<button type="button" data-act="pick-mention" data-email="${esc(p.email)}"><span>${esc(p.name)}</span></button>`).join('')||'<div class="none">No matching teammate. Add them under Team.</div>';
  const r=ctx.el.getBoundingClientRect();
  box.style.left=Math.round(r.left)+'px';box.style.top=Math.round(r.bottom+4)+'px';box.style.width=Math.max(160,Math.min(260,r.width))+'px';
  box.hidden=false;
}
function pickMention(email){
  if(!mentionCtx)return;
  const p=people().find(x=>x.email===email);if(!p)return;
  const {el,start,end}=mentionCtx;
  const firstName=p.name.trim().split(/\s+/)[0];
  const insert='@'+firstName+' ';
  el.value=el.value.slice(0,start)+insert+el.value.slice(end);
  const pos=start+insert.length;el.setSelectionRange(pos,pos);
  el.dispatchEvent(new Event('input',{bubbles:true}));
  $('#global-mention-sugg').hidden=true;mentionCtx=null;el.focus();
}
// Assigning someone (still a separate, structured list per card - see
// waitBlock()) now uses the same @FirstName autocomplete as every other
// field, replacing the old "@full.email@domain.com" box this used to be.
function addWait(){
  const inp=$('#wait-in'),c=cur();if(!inp||!c)return;
  const v=inp.value.trim();
  const m=v.match(/^@([A-Za-z][A-Za-z'-]*)\s*(.*)$/);
  const p=m&&resolveMentionName(m[1]);
  if(!p){toast('Start by typing @ and picking a name from the list.');return}
  c.waiting.push({id:'w'+Date.now().toString(36),email:p.email,what:m[2]||'Needs your input',done:false,at:Date.now()});
  save(open.k,open.id);renderMain();renderDrawer();const n=$('#wait-in');if(n){n.value='';n.focus()}
}
async function sendFeedback(){
  const inp=$('#fb-message');if(!inp)return;
  const message=inp.value.trim();
  if(!message){toast('Write something before sending.');return}
  const btn=$('[data-act="feedback-send"]');if(btn)btn.disabled=true;
  try{
    await API.req('POST','/api/feedback',{message,page:location.href});
    toast('Thanks — sent.');
    closeDrawer();
  }catch(e){toast(e.message||'Could not send that. Try again.');if(btn)btn.disabled=false}
}
function addComment(){
  const inp=$('#comment-in'),c=cur();if(!inp||!c)return;
  const v=inp.value.trim();if(!v)return;
  c.comments.push({id:'cm'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),author:myEmail||(me&&me.email)||'',name:(me&&me.name)||'',text:v,at:Date.now()});
  registerMentions(c,'comments','',v);
  save(open.k,open.id);renderDrawer();const n=$('#comment-in');if(n)n.focus()
}
function linkCandidates(q){
  const c=cur();if(!c)return [];const t=today();
  const all=[...[...shows.values()].map(x=>({k:'show',id:x.id,c:x,d:x.date||''})),...[...tasks.values()].map(x=>({k:'task',id:x.id,c:x,d:x.due||''}))].filter(r=>r.id!==open.id&&!c.links.includes(r.id));
  q=q.trim().toLowerCase();
  if(!q)return all.filter(r=>r.k==='show'&&r.d&&r.d<t).sort((a,b)=>b.d.localeCompare(a.d)).slice(0,6);
  return all.filter(r=>[r.c.title,r.k==='task'?r.c.room:(r.c.rooms||[]).join(' '),r.c.contact,r.k==='task'?personName(r.c.assignee):''].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.d.localeCompare(a.d)).slice(0,8);
}
const today=()=>iso(new Date());
function updateLinkRes(){
  const inp=$('#link-in'),box=$('#link-res');if(!inp||!box)return;
  if(document.activeElement!==inp){box.hidden=true;return}
  const r=linkCandidates(inp.value);
  box.innerHTML=(inp.value.trim()?'':'<div class="none">Recent past events</div>')+(r.map(x=>`<button type="button" data-act="link-add" data-go="${esc(x.id)}"><span>${x.k==='task'?'Task: ':''}${esc(x.c.title||'Untitled')}</span><small>${esc(linkSub(x))}</small></button>`).join('')||'<div class="none">No matching cards.</div>');
  box.hidden=false;
}

/* ---------- new cards ---------- */
function newCard(k,date){
  const id=(k==='task'?'t':'s')+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  if(k==='task'){const t=normalize('task',{id,title:'',col:'todo',assignee:personFilter!=='all'?personFilter:'',due:date||'',room:'',created:Date.now()});tasks.set(id,t);placeTask(t,'todo',colTasks('todo',id).length)}
  else{shows.set(id,normalize('show',{id,title:'',stage:STAGES[0].id,rooms:roomFilter==='all'?[]:[roomFilter],date:date||'',doors:'',hold:1,contact:'',notes:'',created:Date.now(),sections:blankSections()}));save('show',id)}
  renderMain();openCard(k,id,false);const t=$('#f-title');if(t)t.focus();
}
async function loadExamples(){
  const base=new Date();
  sampleTeam().forEach(p=>{if(!team.some(x=>x.email===p.email))team.push(p)});saveTeam(true);
  sampleShows(base).forEach(s=>{if(!shows.has(s.id)){shows.set(s.id,normalize('show',s));save('show',s.id)}});
  sampleTasks(base).forEach(t=>{if(!tasks.has(t.id)){tasks.set(t.id,normalize('task',t));save('task',t.id)}});
  addLink('ext-2','ex-6');addLink('ext-1','ex-2');addLink('ex-6','ex-8');
  renderMain();
}
async function clearExamples(){
  if(open){const c=cur();if(c&&c.example)closeDrawer()}
  for(const x of [...shows.values()])if(x.example)await removeCard('show',x.id);
  for(const x of [...tasks.values()])if(x.example)await removeCard('task',x.id);
  if(team.some(p=>p.example)){team=team.filter(p=>!p.example);if(!team.some(p=>p.email===personFilter))personFilter='all';saveTeam(true)}
  renderMain();
}

/* ---------- events ---------- */
document.addEventListener('keydown',e=>{
  const t=e.target;
  // An in-progress @mention takes priority over whatever Enter/Escape
  // would otherwise do in this field (posting a comment, adding a wait
  // entry, etc.) - matches picking a suggestion, not the field's own
  // "I'm done typing" action.
  if(mentionCtx&&mentionCtx.el===t){
    if(e.key==='Enter'){e.preventDefault();const list=mentionCandidates(mentionCtx.query);if(list[0])pickMention(list[0].email);return}
    if(e.key==='Escape'){$('#global-mention-sugg').hidden=true;mentionCtx=null;e.stopPropagation();return}
  }
  if(t.id==='rename-in'){if(e.key==='Enter')commitRename();else if(e.key==='Escape'){menuFor=null;menuMode=null;renderMain()}return}
  if(t.id==='wait-in'){if(e.key==='Enter'){e.preventDefault();addWait()}return}
  if(t.id==='link-in'){if(e.key==='Enter'){const r=linkCandidates(t.value)[0];if(r){addLink(open.id,r.id);renderMain();renderDrawer()}}else if(e.key==='Escape')$('#link-res').hidden=true;return}
  if(t.id==='comment-in'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();addComment();return}
  if(t.id==='add-ros'&&e.key==='Enter'){e.preventDefault();const c=cur(),v=t.value.trim();if(c&&v){c.runOfShow.push({label:v,value:''});save(open.k,open.id);renderDrawer();const a=$('#add-ros');if(a)a.focus()}return}
  if(t.id==='add-vendor'&&e.key==='Enter'){e.preventDefault();const c=cur(),v=t.value.trim();if(c&&v){c.vendors.push({name:v,providing:'',contact:''});save(open.k,open.id);renderDrawer();const a=$('#add-vendor');if(a)a.focus()}return}
  if(t.id&&t.id.startsWith('np-')&&e.key==='Enter'){addPerson();return}
  if(t.id&&t.id.startsWith('nu-')&&e.key==='Enter'){adminAct('user-add');return}
  if(t.id==='reset-pw'&&e.key==='Enter'){adminAct('reset-save',resetFor);return}
  if((t.id==='pw-new'||t.id==='pw-cur')&&e.key==='Enter'){adminAct('pw-change');return}
  if(e.key==='Escape'&&open){closeDrawer();return}
  if((e.key==='Enter'||e.key===' ')&&t.classList&&t.classList.contains('card')){e.preventDefault();openCard(t.dataset.k,t.dataset.id,false)}
  if(e.key==='Enter'&&t.dataset&&t.dataset.add){const c=cur(),v=t.value.trim();if(c&&v){listOf(c,t.dataset.add).push({t:v,d:false});save(open.k,open.id);renderMain();renderDrawer();const a=document.getElementById('add-'+t.dataset.add);if(a){a.value='';a.focus()}}}
});
function addPerson(){
  const n=$('#np-name').value.trim(),em=$('#np-email').value.trim().toLowerCase(),r=$('#np-role').value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){toast('Add an email address so they can be @ mentioned.');$('#np-email').focus();return}
  if(team.some(p=>p.email===em)){toast(em+' is already on the team.');return}
  team.push({name:n||em,email:em,role:r});saveTeam(true);renderMain();renderDrawer();const f=$('#np-name');if(f)f.focus();
}
document.addEventListener('mousedown',e=>{if(e.target.closest('.sugg'))e.preventDefault()});
document.addEventListener('click',async e=>{
  const act=e.target.closest('[data-act]');const a=act&&act.dataset.act;const c=cur();
  if(a==='pick-mention')return pickMention(act.dataset.email);
  const vb=e.target.closest('[data-view]');if(vb){view=vb.dataset.view;menuFor=null;lsSet('eb-view',view);return renderMain()}
  const rb=e.target.closest('[data-room]');if(rb){roomFilter=rb.dataset.room;return renderMain()}
  const pb=e.target.closest('[data-person]');if(pb){personFilter=pb.dataset.person;return renderMain()}
  if(a==='close')return closeDrawer();
  if(a==='back'){open=back.pop();confirmDel=false;return renderDrawer()}
  if(a==='team'){if(open&&open.k!=='team')back.push(open);open={k:'team'};return renderDrawer()}
  if(a==='feedback'){if(open&&open.k!=='team'&&open.k!=='feedback')back.push(open);open={k:'feedback'};return renderDrawer()}
  if(a==='feedback-send')return sendFeedback();
  if(a==='wait-mine'){if(!myEmail){open={k:'team'};back=[];renderDrawer();const m=$('#me-in');if(m)m.focus();return toast('Add your email first.')}waitMine=!waitMine;return renderMain()}
  if(a==='load-examples')return loadExamples();
  if(a==='clear-examples')return clearExamples();
  if(a==='cal-prev'){calM--;if(calM<0){calM=11;calY--}return renderMain()}
  if(a==='cal-next'){calM++;if(calM>11){calM=0;calY++}return renderMain()}
  if(a==='cal-today'){calY=now.getFullYear();calM=now.getMonth();return renderMain()}
  if(a==='col-menu'){menuFor=menuFor===act.dataset.stage?null:act.dataset.stage;menuMode=null;return renderMain()}
  if(a&&a.indexOf('col-')===0){
    const i=STAGES.findIndex(x=>x.id===menuFor);if(i<0)return;
    if(a==='col-cancel'){menuFor=null;menuMode=null;return renderMain()}
    if(a==='col-rename'){menuMode='rename';renderMain();return focusRename()}
    if(a==='col-rename-save')return commitRename();
    if(a==='col-remove'){menuMode='remove';return renderMain()}
    if(a==='col-left'||a==='col-right'){const j=a==='col-left'?i-1:i+1;if(j<0||j>=STAGES.length)return;const t=STAGES[i];STAGES[i]=STAGES[j];STAGES[j]=t;saveStages();return renderMain()}
    if(a==='col-add'){const used=STAGES.map(x=>x.c);const col=PALETTE.find(x=>!used.includes(x))||PALETTE[STAGES.length%PALETTE.length];const id='c'+Date.now().toString(36);STAGES.splice(i+1,0,{id,name:'New column',c:col});saveStages();menuFor=id;menuMode='rename';renderMain();return focusRename()}
    if(a==='col-remove-yes'){if(STAGES.length<2)return;const st=STAGES[i],to=STAGES[i>0?i-1:1];
      for(const x of shows.values())if(stageOf(x.stage).id===st.id){x.stage=to.id;save('show',x.id)}
      STAGES.splice(i,1);saveStages();menuFor=null;menuMode=null;renderMain();if(open)renderDrawer();return}
    return;
  }
  if(a==='add-person')return addPerson();
  if(['sign-out','pw-change','reset-ask','reset-save','user-del','user-del-yes','user-add','test-email'].includes(a))return adminAct(a,act.dataset.uid);
  if(a==='del-person'){const p=team.splice(+act.dataset.i,1)[0];if(p&&personFilter===p.email)personFilter='all';saveTeam(true);renderMain();return renderDrawer()}
  if(c){
    const redraw=()=>{save(open.k,open.id);renderMain();renderDrawer()};
    if(a==='del-item'){listOf(c,act.dataset.sec).splice(+act.dataset.i,1);return redraw()}
    if(a==='del-ros'){c.runOfShow.splice(+act.dataset.i,1);return redraw()}
    if(a==='del-vendor'){c.vendors.splice(+act.dataset.i,1);return redraw()}
    if(a==='del-wait'){c.waiting.splice(+act.dataset.i,1);return redraw()}
    if(a==='add-comment')return addComment();
    if(a==='del-comment'){const x=c.comments[+act.dataset.i];if(x&&x.author!==myEmail)return;c.comments.splice(+act.dataset.i,1);return redraw()}
    if(a==='link-add'){addLink(open.id,act.dataset.go);renderMain();renderDrawer();const i=$('#link-in');if(i){i.value='';i.blur()}return}
    if(a==='unlink'){removeLink(open.id,act.dataset.go);renderMain();return renderDrawer()}
    if(a==='go'){const r=find(act.dataset.go);if(r)openCard(r.k,r.id,true);const b=$('#overlay .dbody');if(b)b.scrollTop=0;return}
    if(a==='pri-top'||a==='pri-up'||a==='pri-down'){const i=colTasks(c.col).indexOf(c);placeTask(c,c.col,a==='pri-top'?0:a==='pri-up'?i-1:i+1);renderMain();return renderDrawer()}
    if(a==='pri-backlog'){placeTask(c,'backlog',0);renderMain();return renderDrawer()}
    if(a==='pri-next'){c.doneAt=c.col==='done'?0:c.doneAt;placeTask(c,'todo',colTasks('todo',c.id).length);renderMain();return renderDrawer()}
    if(a==='print-summary'){return printSummary(c,open.k)}
    if(a==='del-ask'){confirmDel=true;return renderDrawer()}
    if(a==='del-no'){confirmDel=false;return renderDrawer()}
    if(a==='del-yes'){const k=open.k,id=open.id;closeDrawer();await removeCard(k,id);return renderMain()}
    if(a==='pick'){return $('#up-file').click()}
    if(a==='pick-floorplan'){return $('#up-floorplan').click()}
    if(a==='pick-poster'){return $('#up-poster').click()}
    if(a==='del-poster'){const old=c.poster;c.poster=null;redraw();if(assets&&old){try{await assets.delete(old.id)}catch(err){}}return}
    if(a==='del-file'){const f=c.files.splice(+act.dataset.i,1)[0];redraw();if(assets&&f){try{await assets.delete(f.id)}catch(err){}}return}
  }
  const nd=e.target.closest('[data-newdate]');if(nd)return newCard('show',nd.dataset.newdate);
  const card=e.target.closest('[data-id]');if(card&&card.dataset.k&&!e.target.closest('.colmenu'))openCard(card.dataset.k,card.dataset.id,false);
});
$('#new-card').onclick=()=>newCard(view==='tasks'?'task':'show','');
document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.secid){d.open?openSecs.add(d.dataset.secid):openSecs.delete(d.dataset.secid)}},true);
$('#overlay').addEventListener('focusin',e=>{if(e.target.id==='link-in')updateLinkRes()});
$('#overlay').addEventListener('focusout',e=>{const b=$('#global-mention-sugg');if(b)b.hidden=true;mentionCtx=null;if(e.target.id==='link-in'){const r=$('#link-res');if(r)r.hidden=true}});
$('#overlay').addEventListener('input',e=>{
  const t=e.target;
  updateMentionSugg();
  if(t.id==='wait-in')return;
  if(t.id==='link-in')return updateLinkRes();
  if(t.id==='acct-name'){clearTimeout(nameTimer);const v=t.value;nameTimer=setTimeout(()=>API.req('PATCH','/api/me',{name:v}).then(r=>{me=Object.assign(me,r.user)}).catch(e=>toast(e.message)),700);return}
  if(t.id==='me-in'){myEmail=t.value.trim().toLowerCase();lsSet('eb-me',myEmail);if(!myEmail)waitMine=false;return renderMain()}
  if(t.dataset.team!==undefined){const p=team[+t.dataset.team];if(!p)return;const f=t.dataset.tf;p[f]=f==='email'?t.value.trim().toLowerCase():t.value;saveTeam();return renderMain()}
  if(t.id&&t.id.startsWith('np-'))return;
  const c=cur();if(!c)return;
  if(t.type==='checkbox'||t.type==='file'||t.id==='up-tag'||t.dataset.add!==undefined)return;
  // sectionId, when set, marks this as a "mentionable" free-text field:
  // registerMentions() below flags any newly-typed @FirstName for that
  // section (collapsible()'s red badge + auto-expand), 'main' meaning
  // the always-visible top-of-card fields rather than a collapsible
  // section. Left null for fields where mentioning someone doesn't make
  // sense (selects, dates, checklist item text, vendor/outside-contact
  // info) - a deliberate scope decision, not an oversight.
  let sectionId=null,oldVal=null;
  if(t.dataset.f){const f=t.dataset.f;
    if(['notes','headliner','openers','contact'].includes(f)){sectionId='main';oldVal=c[f]}
    if(f==='col'){if(c.col==='done'&&t.value!=='done')c.doneAt=0;placeTask(c,t.value,t.value==='backlog'?0:colTasks(t.value,c.id).length)}else c[f]=f==='hold'?+t.value:t.value}
  else if(t.dataset.k==='notes'){sectionId=t.dataset.sec;oldVal=c.sections[t.dataset.sec].notes;c.sections[t.dataset.sec].notes=t.value}
  else if(t.dataset.i!==undefined&&t.dataset.sec)listOf(c,t.dataset.sec)[+t.dataset.i].t=t.value;
  else if(t.dataset.ros!==undefined){if(t.dataset.rosf==='value'){sectionId='ros';oldVal=c.runOfShow[+t.dataset.ros].value}c.runOfShow[+t.dataset.ros][t.dataset.rosf]=t.value}
  else if(t.dataset.sf!==undefined){sectionId='security';oldVal=c.security[t.dataset.sf];c.security[t.dataset.sf]=t.value}
  else if(t.dataset.hf!==undefined){sectionId='hospitality';oldVal=c.hospitality[t.dataset.hf];c.hospitality[t.dataset.hf]=t.value}
  else if(t.dataset.dept!==undefined&&t.dataset.deptf){if(['rental','riderDetails','contacts'].includes(t.dataset.deptf)){sectionId=t.dataset.dept;oldVal=c.sections[t.dataset.dept][t.dataset.deptf]}c.sections[t.dataset.dept][t.dataset.deptf]=t.value}
  else if(t.dataset.lead!==undefined)c.leads[t.dataset.lead]=t.value;
  else if(t.dataset.leadout!==undefined&&t.dataset.leadoutf)c.leadsOutside[t.dataset.leadout][t.dataset.leadoutf]=t.value;
  else if(t.dataset.vendor!==undefined&&t.dataset.vf)c.vendors[+t.dataset.vendor][t.dataset.vf]=t.value;
  else return;
  if(sectionId)registerMentions(c,sectionId,oldVal,t.value);
  save(open.k,open.id);renderMain();
  if(t.tagName==='SELECT'||t.type==='date')renderDrawer();
});
$('#overlay').addEventListener('change',async e=>{
  const t=e.target;
  if(t.dataset.urole){try{const r=await API.req('PATCH','/api/users/'+encodeURIComponent(t.dataset.urole),{role:t.value});users=r.users}catch(x){toast(x.message)}renderDrawer();return}
  if(t.id==='acct-notify'){const v=t.checked;try{const r=await API.req('PATCH','/api/me',{notifyEmail:v});me=Object.assign(me,r.user)}catch(x){t.checked=!v;toast(x.message)}return}
  const c=cur();if(!c)return;
  if(t.dataset.waitDone!==undefined){c.waiting[+t.dataset.waitDone].done=t.checked;save(open.k,open.id);renderMain();renderDrawer();return}
  if(t.type==='checkbox'&&t.dataset.sec){listOf(c,t.dataset.sec)[+t.dataset.i].d=t.checked;save(open.k,open.id);renderMain();renderDrawer();return}
  if(t.type==='checkbox'&&t.dataset.roomPick!==undefined){const r=t.dataset.roomPick;if(t.checked){if(!c.rooms.includes(r))c.rooms.push(r)}else c.rooms=c.rooms.filter(x=>x!==r);save(open.k,open.id);renderMain();renderDrawer();return}
  if(t.type==='checkbox'&&t.dataset.sf!==undefined){c.security[t.dataset.sf]=t.checked;save(open.k,open.id);return}
  if(t.type==='checkbox'&&t.dataset.dept!==undefined&&t.dataset.deptf){c.sections[t.dataset.dept][t.dataset.deptf]=t.checked;save(open.k,open.id);return}
  if(t.id==='up-file'&&assets){const tag=$('#up-tag').value,list=[...t.files];t.value='';await doUpload(list,tag)}
  if(t.id==='up-floorplan'&&assets){const list=[...t.files];t.value='';await doUpload(list,'Floorplan')}
  if(t.id==='up-poster'&&assets){const f=t.files[0];t.value='';if(f)await uploadPoster(f)}
});
async function doUpload(list,tag){
  if(!assets||!open)return;const k=open.k,id=open.id;
  for(const f of list){
    const ext=f.name.split('.').pop().toLowerCase(),type=TYPES[ext];
    if(!type){toast(`Can't store .${ext} files here. Save "${f.name}" as a PDF and upload that.`);continue}
    toast('Uploading '+f.name+'…');
    try{const r=await assets.upload(f,{type});const cc=mapOf(k).get(id);if(!cc)break;
      cc.files.push({id:r.id,name:f.name,type:r.contentType,size:r.sizeBytes,tag});save(k,id);toast('Uploaded '+f.name);renderMain();if(open&&open.id===id)renderDrawer()}
    catch(err){const code=err&&err.code;toast(code==='too_large'?f.name+' is over the 20 MB limit.':code==='quota_or_state'?'Storage for this board is full. Remove some files first.':code==='unsupported_type'?f.name+" isn't a file type this board can store.":'Could not upload '+f.name+'. Try again.')}
  }
}
// A single poster image, stored separately from the general files list,
// not an array - uploading a new one always replaces (not adds to) the
// old one. Anyone can upload/replace; only an admin can clear it outright
// (see del-poster's click handler and api.php's matching server-side rule).
async function uploadPoster(file){
  if(!assets||!open)return;const k=open.k,id=open.id;
  const ext=file.name.split('.').pop().toLowerCase(),type=TYPES[ext];
  if(!type||!type.startsWith('image/')){toast('Poster images must be PNG, JPG, GIF or WebP.');return}
  toast('Uploading poster…');
  try{
    const r=await assets.upload(file,{type});const cc=mapOf(k).get(id);if(!cc)return;
    const old=cc.poster;
    cc.poster={id:r.id,name:file.name,type:r.contentType,size:r.sizeBytes};
    save(k,id);toast('Poster updated');renderMain();if(open&&open.id===id)renderDrawer();
    if(old)try{await assets.delete(old.id)}catch(e){}
  }catch(err){const code=err&&err.code;toast(code==='too_large'?'That image is over the 20 MB limit.':code==='quota_or_state'?'Storage for this board is full. Remove some files first.':'Could not upload the poster. Try again.')}
}
async function adminAct(a,uid){
  const val=id=>{const el=document.getElementById(id);return el?el.value:''};
  const checked=id=>{const el=document.getElementById(id);return !!(el&&el.checked)};
  try{
    if(a==='sign-out'){await API.req('POST','/api/logout');location.hash='';return location.reload()}
    if(a==='pw-change'){await API.req('POST','/api/password',{current:val('pw-cur'),next:val('pw-new')});toast('Password changed.');$('#pw-cur').value='';$('#pw-new').value='';return}
    if(a==='reset-ask'){resetFor=uid;removeFor=null;renderDrawer();const i=$('#reset-pw');if(i)i.focus();return}
    if(a==='reset-save'){const invited=checked('reset-invite');const r=await API.req('PATCH','/api/users/'+encodeURIComponent(uid),{password:val('reset-pw'),sendInvite:invited});users=r.users;resetFor=null;renderDrawer();return toast(invited?'Password reset and emailed to them.':'Password reset. Give them the new one.')}
    if(a==='user-del'){removeFor=uid;resetFor=null;return renderDrawer()}
    if(a==='user-del-yes'){const r=await API.req('DELETE','/api/users/'+encodeURIComponent(uid));users=r.users;removeFor=null;renderMain();return renderDrawer()}
    if(a==='user-add'){const invited=checked('nu-invite');const r=await API.req('POST','/api/users',{name:val('nu-name'),email:val('nu-email'),password:val('nu-pass'),role:'member',sendInvite:invited});users=r.users;renderMain();renderDrawer();const f=$('#nu-name');if(f)f.focus();return toast(invited?'Login added and welcome email sent.':'Login added. Send them the board link, their email and the temporary password.')}
    if(a==='test-email'){const r=await API.req('POST','/api/test-email');return toast('Test email sent to '+r.to+'.')}
  }catch(e){toast(e.message)}
}
let nameTimer=null;
/* drag and drop: events change stage; tasks change column and priority */
let drag=null;
function clearDrop(){document.querySelectorAll('.over,.dropline').forEach(x=>x.classList.remove('over','dropline'))}
function dropTarget(col,y){const cards=[...col.querySelectorAll('.card:not(.dragging)')];return cards.find(c=>{const r=c.getBoundingClientRect();return y<r.top+r.height/2})||null}
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('.card');if(!c)return;drag={k:c.dataset.k,id:c.dataset.id};e.dataTransfer.setData('text/plain',c.dataset.id);e.dataTransfer.effectAllowed='move';c.classList.add('dragging')});
document.addEventListener('dragend',()=>{drag=null;document.querySelectorAll('.dragging').forEach(x=>x.classList.remove('dragging'));clearDrop()});
document.addEventListener('dragover',e=>{if(!drag)return;const col=e.target.closest&&e.target.closest(drag.k==='task'?'.col[data-tcol]':'.col[data-stage]');if(!col)return;e.preventDefault();
  clearDrop();col.classList.add('over');if(drag.k==='task'&&col.dataset.tcol!=='done'){const t=dropTarget(col,e.clientY);if(t)t.classList.add('dropline')}});
document.addEventListener('drop',e=>{if(!drag)return;
  if(drag.k==='task'){const col=e.target.closest&&e.target.closest('.col[data-tcol]');if(!col)return;e.preventDefault();const t=tasks.get(drag.id);
    if(t){const cid=col.dataset.tcol,before=dropTarget(col,e.clientY),full=colTasks(cid,t.id);
      let idx;if(before){idx=full.findIndex(x=>x.id===before.dataset.id)}else{const vis=[...col.querySelectorAll('.card:not(.dragging)')];const last=vis[vis.length-1];idx=last?full.findIndex(x=>x.id===last.dataset.id)+1:full.length}
      if(idx<0)idx=full.length;if(t.col==='done'&&cid!=='done')t.doneAt=0;placeTask(t,cid,idx)}}
  else{const col=e.target.closest&&e.target.closest('.col[data-stage]');if(!col)return;e.preventDefault();const s=shows.get(drag.id);if(s&&s.stage!==col.dataset.stage){s.stage=col.dataset.stage;save('show',drag.id)}}
  drag=null;clearDrop();renderMain();if(open)renderDrawer()});

/* ---------- server connection ---------- */
const API={async req(method,url,body,headers){
  // Blob (plain file download) and FormData (multipart upload) bodies are
  // sent as-is, with no content-type header set manually - for FormData
  // especially, the browser must set its own multipart boundary, which a
  // hardcoded header would break (and did, before this).
  const isRaw=(typeof Blob!=='undefined'&&body instanceof Blob)||(typeof FormData!=='undefined'&&body instanceof FormData);
  // ModSecurity (the host's WAF) rejects some fetch() calls with a 406 when
  // Accept is missing or left at fetch's own default of '*/*' - notably hit
  // on PDF uploads. A browser-style Accept value, present on every request,
  // works around that at the WAF layer before it ever reaches api.php.
  // x-requested-with uses 'XMLHttpRequest' (the jQuery/browser-AJAX
  // convention most WAF rulesets recognize), not an app-specific string -
  // see run_api()'s docblock in lib/http.php for why the CSRF defense
  // doesn't depend on the value itself.
  const hd=Object.assign({'x-requested-with':'XMLHttpRequest','accept':'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8'},body!==undefined&&!isRaw?{'content-type':'application/json'}:{},headers||{});
  let r;
  try{r=await fetch(url,{method,headers:hd,credentials:'same-origin',body:body===undefined?undefined:isRaw?body:JSON.stringify(body)})}
  catch(e){throw Object.assign(new Error("Can't reach the board server."),{status:0,code:'unavailable'})}
  let j=null;try{j=await r.json()}catch(e){}
  if(r.status===401&&me&&j&&j.code==='signed_out')signedOut();
  if(!r.ok)throw Object.assign(new Error((j&&j.error)||('Request failed ('+r.status+')')),{status:r.status,code:(j&&j.code)||'error'});
  return j||{};
}};
function signedOut(){if(signedOut.done)return;signedOut.done=true;toast('You were signed out. Sign in again.');setTimeout(()=>location.reload(),1500)}
/* A small store with the same shape the page already uses: doc(path).set/delete/onSnapshot, collection(name).onSnapshot */
function makeDb(initial){
  const cols={shows:new Map(),tasks:new Map(),config:new Map()};
  const load=docs=>{for(const c in cols){cols[c].clear();const src=(docs&&docs[c])||{};for(const id in src)cols[c].set(id,src[id])}};
  load(initial);
  const colL={},docL={};
  const meta={fromCache:false,hasPendingWrites:false};
  const snap=(id,d)=>d?{id,exists:true,data:()=>d,metadata:meta}:{id,exists:false,data:()=>undefined,metadata:meta};
  const fireCol=c=>(colL[c]||[]).forEach(n=>{const docs=[...cols[c]].map(([id,d])=>snap(id,d));n({docs,size:docs.length,empty:!docs.length,metadata:meta})});
  const fireDoc=(c,id)=>(docL[c+'/'+id]||[]).forEach(n=>n(snap(id,cols[c].get(id))));
  const url=(c,id)=>'/api/docs/'+c+'/'+encodeURIComponent(id);
  return {
    apply(c,id,data){if(!cols[c])return;if(data===null)cols[c].delete(id);else cols[c].set(id,data);fireCol(c);fireDoc(c,id)},
    replaceAll(docs){load(docs);Object.keys(cols).forEach(fireCol);Object.keys(docL).forEach(k=>{const [c,id]=k.split('/');fireDoc(c,id)})},
    doc(p){const [c,id]=p.split('/');return {
      async set(d){await API.req("PUT",url(c,id),d)},
      async delete(){await API.req('DELETE',url(c,id))},
      onSnapshot(next){const k=c+'/'+id;(docL[k]=docL[k]||[]).push(next);setTimeout(()=>next(snap(id,cols[c].get(id))));return ()=>{}}}},
    collection(c){return {onSnapshot(next){(colL[c]=colL[c]||[]).push(next);setTimeout(()=>fireCol(c));return ()=>{}}}}
  };
}
// Sent as multipart/form-data (the standard encoding any real <input
// type=file> form produces, same as e.g. WordPress's own uploader) rather
// than a raw request body - the host's ModSecurity WAF was returning a
// 406 for PDF uploads specifically (never images or text) when sent raw.
function makeAssets(){return {
  upload:(file,o)=>{const fd=new FormData();fd.append('file',file,file.name);fd.append('type',o.type);return API.req('POST','/api/files',fd)},
  delete:id=>API.req('DELETE','/api/files/'+encodeURIComponent(id))}}
let offTimer=null,pollCursor=0,pollTimer=null,usersSnapshot='';
/* Polling replacement for the old EventSource('/api/events'): hits GET /api/changes?since=<cursor>
   every ~3s. `cursor` seeds from /api/state's own cursor field (see the caller below), and each
   response's `cursor` (a seq value, not a timestamp — see lib/db.php's docsSince() for why) becomes the next
   poll's `since`. Each returned doc is fed into db.apply(col,id,data) exactly like the SSE handler
   did (data is already null for a deleted doc, so no separate "deleted" flag is needed here). */
function connectLive(cursor){
  pollCursor=cursor||0;usersSnapshot=JSON.stringify(users);
  pollTick();
}
async function pollTick(){
  try{
    const r=await API.req('GET','/api/changes?since='+encodeURIComponent(pollCursor));
    clearTimeout(offTimer);if(offline){offline=false;renderNotes()}
    mode='live';pollCursor=r.cursor;
    (r.docs||[]).forEach(d=>db.apply(d.col,d.id,d.data));
    const nu=JSON.stringify(r.users||[]);
    if(nu!==usersSnapshot){usersSnapshot=nu;users=r.users||[];const mine=users.find(u=>u.id===me.id);if(mine)Object.assign(me,mine);refresh()}
  }catch(e){
    if(e&&e.status===401)return;
    clearTimeout(offTimer);offTimer=setTimeout(()=>{offline=true;renderNotes();fetch('/api/status',{credentials:'same-origin'}).then(r=>r.json()).then(s=>{if(!s.user)signedOut()}).catch(()=>{})},5000);
  }
  pollTimer=setTimeout(pollTick,3000);
}
function showAuth(kind){
  document.body.classList.add('auth');
  const setup=kind==='setup';
  $('#main').innerHTML=`<form class="authbox" id="auth-form" novalidate>
    <h2>${setup?'Set up':'Sign in'}</h2>
    <p class="hint">${setup?'Create the first admin account. You can add everyone else from Team once you are in.':'Use the email and password your admin gave you.'}</p>
    ${setup?'<label class="f">Your name<input id="a-name" type="text" autocomplete="name"></label>':''}
    <label class="f">Email<input id="a-email" type="email" autocomplete="username"></label>
    <label class="f">Password<input id="a-pass" type="password" autocomplete="${setup?'new-password':'current-password'}"></label>
    ${setup?'<p class="hint">At least 8 characters.</p>':''}
    <p class="err" id="a-err" role="alert" hidden></p>
    <button class="btn primary" type="submit">${setup?'Create admin account':'Sign in'}</button>
    ${setup?'':'<p class="hint">Forgot your password? Ask an admin to reset it under Team.</p>'}
  </form>`;
  $('#auth-form').addEventListener('submit',async e=>{e.preventDefault();const err=$('#a-err');err.hidden=true;
    const body={email:$('#a-email').value,password:$('#a-pass').value};if(setup)body.name=$('#a-name').value;
    try{await API.req('POST',setup?'/api/setup':'/api/login',body);location.reload()}catch(x){err.textContent=x.message;err.hidden=false}});
  const f=$(setup?'#a-name':'#a-email');if(f)f.focus();
}
function refresh(){if(menuMode!=='rename')renderMain();
  if(open){if(open.k!=='team'&&open.k!=='feedback'&&!mapOf(open.k).has(open.id)){open=null;back=[];renderDrawer()}else if(!$('#overlay').contains(document.activeElement))renderDrawer()}}
{const v=lsGet('eb-view');if(['events','tasks','cal'].includes(v))view=v}
renderMain();
(async()=>{
  let st;
  try{st=await API.req('GET','/api/status')}catch(e){mode='down';return renderMain()}
  if(st.setup)return showAuth('setup');
  if(!st.user)return showAuth('login');
  me=st.user;mailOn=!!st.mail;myEmail=me.email;emailDetected=true;
  let s;try{s=await API.req('GET','/api/state')}catch(e){mode='down';return renderMain()}
  users=s.users||[];db=makeDb(s.docs);assets=makeAssets();
  const sub=(colName,k,map)=>db.collection(colName).onSnapshot(snap=>{
    if(k==='show')mode='live';
    const seen=new Set();
    snap.docs.forEach(d=>{seen.add(d.id);if(!dirty.has(key(k,d.id))){const c=JSON.parse(JSON.stringify(d.data()));c.id=d.id;map.set(d.id,normalize(k,c))}});
    for(const id of [...map.keys()])if(!seen.has(id)&&!dirty.has(key(k,id)))map.delete(id);
    refresh();
  });
  sub('shows','show',shows);sub('tasks','task',tasks);
  db.doc('config/board').onSnapshot(snap=>{
    const d=snap.exists&&snap.data();if(!d||!Array.isArray(d.stages)||!d.stages.length||menuMode==='rename')return;
    const st2=JSON.parse(JSON.stringify(d.stages)).filter(x=>x&&x.id&&x.name);if(!st2.length)return;STAGES=st2;
    if(menuFor&&!STAGES.some(x=>x.id===menuFor)){menuFor=null;menuMode=null}refresh();
  });
  db.doc('config/team').onSnapshot(snap=>{
    if(teamDirty)return;const d=snap.exists&&snap.data();team=d&&Array.isArray(d.people)?JSON.parse(JSON.stringify(d.people)).filter(p=>p&&p.email):[];refresh();
  });
  setTimeout(openFromHash,0);
  window.addEventListener('hashchange',openFromHash);
  connectLive(s.cursor);
})();
