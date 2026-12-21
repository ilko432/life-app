// Schickt Mitteilungen für Geburtstage, Termine und Ziele. Läuft stündlich über GitHub Actions.
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
webpush.setVapidDetails('https://ilko432.github.io/life-app/', process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);

const TZ = 'Europe/Zurich', DIGEST_HOUR = 9, TEST = process.env.TEST === 'true';
const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false })
  .formatToParts(new Date()).map(x => [x.type, x.value]));
const pm = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, minute: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value]));
const today = `${p.year}-${p.month}-${p.day}`, hour = Number(p.hour) % 24, nowMin = hour * 60 + Number(pm.minute);
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tomorrow = addDays(today, 1), in7 = addDays(today, 7);
const on = (e, day) => e.yearly ? e.on_date.slice(5) === day.slice(5) : e.on_date === day;
const age = e => { const y = Number(e.on_date.slice(0, 4)); return y > 1900 ? ` (wird ${Number(p.year) - y})` : ''; };

const get = async t => { const { data, error } = await sb.from(t).select('*'); if (error) throw error; return data; };
const [subs, events, goals] = await Promise.all([get('push_subscriptions'), get('events'), get('goals')]);
const steps = await get('goal_steps').catch(() => []);
const todos = await get('todos').catch(() => []);

// GitHub startet geplante Läufe oft verspätet. Darum: Morgen-Zusammenfassung beim ersten Lauf ab 9 Uhr,
// und jede Mitteilung höchstens einmal (gemerkt in notify_log).
let logOk = true;
async function claim(uid, kind) {
  if (!logOk) return null;
  const { error } = await sb.from('notify_log').insert({ user_id: uid, day: today, kind });
  if (!error) return true;
  if (error.code === '23505') return false;
  console.error('notify_log nicht verfügbar:', error.message); logOk = false; return null;
}
const { data: ul } = await sb.auth.admin.listUsers();
const userIds = ul.users.map(u => u.id);
const digest = new Set();
if (hour >= DIGEST_HOUR) for (const uid of userIds) {
  const r = await claim(uid, 'digest');
  if (r === true || (r === null && hour === DIGEST_HOUR)) digest.add(uid);
}

// ---- Studie des Tages (PubMed, ohne Konto) ----
const TOPICS = [
  { key: 'ueberzeugen', label: 'Überzeugen', q: '(persuasion[tiab] OR "social influence"[tiab] OR "attitude change"[tiab])' },
  { key: 'koerpersprache', label: 'Körpersprache', q: '("body language"[tiab] OR "nonverbal communication"[tiab] OR "nonverbal behavior"[tiab] OR "nonverbal behaviour"[tiab])' },
  { key: 'umgangsformen', label: 'Umgangsformen', q: '(politeness[tiab] OR etiquette[tiab] OR "first impression"[tiab] OR "first impressions"[tiab] OR "social norms"[tiab])' },
  { key: 'gesund_altern', label: 'Gesund altern', q: '("healthy aging"[tiab] OR "healthy ageing"[tiab] OR longevity[tiab] OR "biological age"[tiab] OR "biological aging"[tiab]) AND humans[mh]' },
  { key: 'selbstvertrauen', label: 'Selbstvertrauen', q: '("self-confidence"[tiab] OR "self-efficacy"[tiab] OR "self-esteem"[tiab])' },
  { key: 'selbstoptimierung', label: 'Selbstoptimierung', q: '("habit formation"[tiab] OR "self-regulation"[tiab] OR "goal setting"[tiab] OR "self-control"[tiab] OR "behavior change"[tiab])' },
  { key: 'selbstgespraeche', label: 'Selbstgespräche', q: '("self-talk"[tiab] OR "inner speech"[tiab] OR "self-compassion"[tiab] OR "distanced self-talk"[tiab])' }
];
const newStudy = {};
async function pubmed(path) {
  const r = await fetch('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/' + path + '&tool=life-app');
  if (!r.ok) throw new Error('PubMed ' + r.status);
  return r.json();
}
async function studyOfTheDay(forUsers) {
  const dayNo = Math.floor(Date.parse(today + 'T00:00:00Z') / 864e5);
  const topic = TOPICS[dayNo % TOPICS.length];
  const ids = (await pubmed(`esearch.fcgi?db=pubmed&retmode=json&retmax=40&sort=relevance&datetype=pdat&reldate=120&term=${encodeURIComponent(topic.q + ' AND hasabstract')}`)).esearchresult.idlist;
  if (!ids.length) return;
  for (const u of forUsers.map(id => ({ id }))) {
    const { data: have } = await sb.from('studies').select('pmid').eq('user_id', u.id).in('pmid', ids);
    const known = new Set((have || []).map(x => x.pmid));
    const pick = ids.find(id => !known.has(id));
    if (!pick) continue;
    const sum = (await pubmed(`esummary.fcgi?db=pubmed&retmode=json&id=${pick}`)).result[pick];
    const row = { user_id: u.id, pmid: pick, title: sum.title.replace(/<[^>]+>/g, ''), journal: sum.fulljournalname || sum.source, pubdate: sum.pubdate, topic: topic.label, url: `https://pubmed.ncbi.nlm.nih.gov/${pick}/` };
    const { error } = await sb.from('studies').insert(row);
    if (error) { console.error('Studie speichern:', error.message); continue; }
    newStudy[u.id] = row;
  }
}
{ const su = TEST ? userIds : [...digest]; if (su.length) try { await studyOfTheDay(su); } catch (e) { console.error('Studie des Tages:', e.message); } }

async function messagesFor(uid) {
  const m = [];
  if (TEST) m.push({ title: 'Life-App', body: 'Test: Mitteilungen funktionieren!', tag: 'test' });
  const ev = events.filter(e => e.user_id === uid), gl = goals.filter(g => g.user_id === uid && g.progress < 100);
  if (newStudy[uid]) m.push({ title: 'Studie des Tages · ' + newStudy[uid].topic, body: newStudy[uid].title, tag: 'study' + today });
  if (digest.has(uid)) {
    for (const e of ev.filter(e => on(e, today)))
      m.push(e.kind === 'geburtstag'
        ? { title: '🎂 Heute', body: `${e.title} hat Geburtstag${age(e)}`, tag: 'b' + e.id }
        : { title: 'Heute', body: `${e.title}${e.at_time ? ' um ' + e.at_time.slice(0, 5) + ' Uhr' : ''}`, tag: 'e' + e.id });
    for (const e of ev.filter(e => e.kind === 'geburtstag' && on(e, tomorrow)))
      m.push({ title: 'Morgen', body: `${e.title} hat Geburtstag${age(e)}`, tag: 'bm' + e.id });
    for (const g of gl.filter(g => g.deadline === in7 || g.deadline === today))
      m.push({ title: 'Ziel', body: g.deadline === today ? `Heute ist die Frist für: ${g.title}` : `Noch 7 Tage für: ${g.title}`, tag: 'g' + g.id });
    const td = todos.filter(t => t.user_id === uid && !t.done && t.due && t.due <= today);
    if (td.length) m.push({ title: 'To-Do heute', body: td.length === 1 ? td[0].title : `${td.length} Aufgaben: ` + td.slice(0, 3).map(t => t.title).join(', ') + (td.length > 3 ? ' …' : ''), tag: 'todo' + today });
    for (const x of steps.filter(x => x.user_id === uid && (x.percent ?? (x.done ? 100 : 0)) < 100 && (x.due === today || x.due === addDays(today, 3)))) {
      const g = goals.find(g => g.id === x.goal_id);
      m.push({ title: 'Zwischenziel', body: `${x.due === today ? 'Heute fällig' : 'In 3 Tagen fällig'}: ${x.title}${g ? ' (' + g.title + ')' : ''}`, tag: 's' + x.id });
    }
  }
  for (const e of ev.filter(e => e.at_time && on(e, today))) {
    const start = Number(e.at_time.slice(0, 2)) * 60 + Number(e.at_time.slice(3, 5)), left = start - nowMin;
    if (left < 0 || left > 90) continue;
    const r = await claim(uid, 'h' + e.id);
    if (r === true || (r === null && Number(e.at_time.slice(0, 2)) === hour + 1))
      m.push({ title: left <= 60 ? 'Gleich' : 'In Kürze', body: `${e.title} um ${e.at_time.slice(0, 5)} Uhr`, tag: 'h' + e.id });
  }
  return m;
}

let sent = 0;
const msgs = {};
for (const uid of new Set(subs.map(s => s.user_id))) msgs[uid] = await messagesFor(uid);
for (const s of subs) {
  for (const msg of msgs[s.user_id]) {
    try { await webpush.sendNotification(s.sub, JSON.stringify(msg)); sent++; }
    catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) { await sb.from('push_subscriptions').delete().eq('id', s.id); break; }
      console.error('Fehler beim Senden:', err.statusCode, err.body);
    }
  }
}
console.log(`${today} ${hour} Uhr: ${sent} Mitteilung(en) an ${subs.length} Gerät(e).`);
