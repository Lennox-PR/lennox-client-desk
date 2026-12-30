// Klientdesk – mötesanteckningar från Teams-transkriptioner.
// Körs av GitHub Actions (.github/workflows/anteckningar.yml) varje timme på vardagar.
// För kundmöten som har slutat och som har en transkription i Teams:
//  1. Hämtar transkriptionen (Microsoft Graph, bara möten som någon i kundens projektgrupp har organiserat).
//  2. Claude läser den, utan webb, och skriver anteckningar: sammanfattning, beslut, viktiga punkter och åtgärder.
//  3. Anteckningarna sparas som Word (Lennox Word-mall om den finns) i kundens mapp, standard ”Mötesanteckningar”.
//  4. Lennox åtgärder blir förslag i Klientdesk (_klientdesk/anteckningar.json) som projektledaren lägger till som uppgifter.
// Privata möten används aldrig. Befintliga anteckningar skrivs aldrig över. Transkriptionen sparas inte.
// Loggen innehåller bara antal, aldrig kundnamn, mötesrubriker eller namn.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { C, readConfig, graphClient, mergeClients, isMain, hasJobLogin } from './lib.mjs';
import { runClaude, NO_WEB } from './kalender.mjs';

const require = createRequire(import.meta.url);
const docx = require('docx');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const LOOKBACK_DAYS = 3, MAX_PER_RUN = 6, KEEP_DAYS = 30, MAX_CHARS = 200000;
const hash = s => createHash('sha1').update(s).digest('hex').slice(0, 12);
const quiet = s => String(s || '').replace(/\S+@\S+/g, '…').replace(/'[^']*'/g, '…').replace(/\s+/g, ' ').slice(0, 160); // inga namn eller adresser i loggen

export async function run({ env = process.env, fetch = globalThis.fetch, now = () => new Date(), sleep = ms => new Promise(r => setTimeout(r, ms)), log = console.log, claude = runClaude } = {}) {
  const CD = readConfig(env.CONFIG_FILE || undefined);
  if (!hasJobLogin(env) || !CD.siteUrl) { log('Microsoft 365 är inte uppsatt än (AZURE_CLIENT_ID, federerad inloggning eller siteUrl i config.js saknas) – hoppar över.'); return { skipped: 'not-configured' }; }
  if (!env.CLAUDE_CODE_OAUTH_TOKEN && !env.ANTHROPIC_API_KEY) { log('Ingen inloggning för Claude (CLAUDE_CODE_OAUTH_TOKEN eller ANTHROPIC_API_KEY) – hoppar över.'); return { skipped: 'no-claude' }; }
  const gc = graphClient({ env, fetch, sleep, CD }), { g, gAll, enc } = gc;
  const sp = await gc.open();
  const cfg = (await sp.readJson('config.json')) || {};
  if (cfg.notesOff) { log('Mötesanteckningar är avstängda under Inställningar – hoppar över.'); return { skipped: 'off' }; }
  const folders = await gAll(`/drives/${sp.drive.id}/items/${sp.root.id}/children?$top=200&$select=id,name,folder,webUrl`);
  const clients = mergeClients(folders, cfg.clients).filter(c => !c.hidden && !c.notesOff);
  const state = (await sp.readJson('anteckningar.json').catch(() => null)) || { version: 1 };
  state.done ||= {}; state.clients ||= {};
  const t = now(), from = new Date(t.getTime() - LOOKBACK_DAYS * 864e5);

  /* Kundmöten som har slutat, som någon i kundens projektgrupp har organiserat och som är Teams-möten. */
  const lower = x => String(x || '').trim().toLowerCase();
  const peopleOf = n => { const p = cfg.clients?.[n] || {}; return [...new Set([p.lead, ...(Array.isArray(p.members) ? p.members : [])].map(lower).filter(Boolean))]; };
  const mailboxes = [...new Set(clients.flatMap(c => peopleOf(c.name)))];
  const domains = new Set(mailboxes.map(m => m.split('@')[1]).filter(Boolean));
  const sel = 'id,iCalUId,subject,start,end,isAllDay,isCancelled,sensitivity,attendees,organizer,onlineMeeting,seriesMasterId';
  const meetings = new Map(); let calFail = 0;
  for (const mb of mailboxes) {
    let raw = [];
    try { raw = await gAll(`/users/${enc(mb)}/calendarView?startDateTime=${from.toISOString()}&endDateTime=${t.toISOString()}&$top=200&$select=${sel}`); } catch { calFail++; continue; }
    for (const e of raw) {
      if (e.isCancelled || e.isAllDay || e.sensitivity === 'private' || !e.onlineMeeting?.joinUrl) continue;
      if (lower(e.organizer?.emailAddress?.address) !== mb) continue;
      const m = { key: e.seriesMasterId || e.id, uid: e.iCalUId || e.id, subject: e.subject || 'Möte', organizer: mb,
        start: new Date(e.start.dateTime.slice(0, 19) + 'Z'), end: new Date(e.end.dateTime.slice(0, 19) + 'Z'),
        attendees: [{ name: e.organizer?.emailAddress?.name || '', email: mb }, ...(e.attendees || []).map(a => ({ name: a.emailAddress?.name || a.emailAddress?.address || '', email: lower(a.emailAddress?.address) }))] };
      if (m.end.getTime() > t.getTime() - 10 * 60e3) continue; // pågår eller slutade nyss: transkriptionen är inte klar
      const c = C.clientOfAny({ ...m, keys: [m.key] }, clients, cfg.meetingMap);
      if (!c || !peopleOf(c.name).includes(mb)) continue;
      const k = hash(m.uid + '|' + m.start.toISOString());
      if (!state.done[k] && !meetings.has(k)) meetings.set(k, { ...m, k, client: c });
    }
  }
  log(`${mailboxes.length} kalendrar lästa${calFail ? `, ${calFail} gick inte att läsa` : ''}. ${meetings.size} avslutade kundmöten i Teams att titta på.`);
  if (!meetings.size) { await save(); return { meetings: 0, created: 0, errors: 0 }; }

  /* Transkriptioner per organisatör för hela perioden, kopplade till mötena på tiden. */
  const ids = {}, trans = {}; let blocked = '';
  for (const mb of new Set([...meetings.values()].map(m => m.organizer))) {
    try {
      ids[mb] ||= (cfg.team || []).find(x => lower(x.email) === mb && x.oid)?.oid || (await g(`/users/${enc(mb)}?$select=id`)).id; // id sparas när personen loggar in i Klientdesk
      trans[mb] = await gAll(`/users/${ids[mb]}/onlineMeetings/getAllTranscripts(meetingOrganizerUserId='${ids[mb]}',startDateTime=${from.toISOString()},endDateTime=${t.toISOString()})`);
    } catch (err) {
      trans[mb] = [];
      const msg = String(err.message || '');
      if (/disabled for this tenant|GraphAccessToTranscriptsDisabled/i.test(msg)) blocked = 'Teams släpper inte ut transkriptioner: slå på Microsoft Graph access under Meetings › Meeting settings › Transcript API access i Teams administrationscenter (se README).';
      else if (/application access policy|not allowed to perform operations on the user|RSC permission/i.test(msg)) blocked ||= 'Jobbet saknar Teams-åtkomstpolicy för någon organisatör (se README, Mötesanteckningar).';
      else if (/403|Authorization|Forbidden|insufficient/i.test(msg)) blocked ||= 'Jobbet saknar behörigheten OnlineMeetingTranscript.Read.All, eller en organisatör har aldrig loggat in i Klientdesk (se README, Mötesanteckningar).';
      else blocked ||= 'Transkriptionerna kunde inte läsas (' + quiet(msg) + ').';
    }
  }
  if (blocked) log(blocked);
  const tpl = await lennoxTemplate(cfg);
  let created = 0, errors = 0, noTranscript = 0, waiting = 0;
  for (const m of [...meetings.values()].sort((a, b) => a.start - b.start)) {
    const ts = (trans[m.organizer] || []).filter(x => { const at = new Date(x.createdDateTime).getTime(); return at >= m.start.getTime() - 20 * 60e3 && at <= m.end.getTime() + 10 * 60e3; })
      .sort((a, b) => String(a.createdDateTime).localeCompare(String(b.createdDateTime)));
    if (!ts.length) { noTranscript++; continue; }
    if (created + errors >= MAX_PER_RUN) { waiting++; continue; }
    const dir = mkdtempSync(path.join(tmpdir(), 'anteckningar-'));
    try {
      let text = '';
      for (const x of ts) {
        const r = await g(`/users/${ids[m.organizer]}/onlineMeetings/${enc(x.meetingId)}/transcripts/${enc(x.id)}/content?$format=text/vtt`, { json: false });
        text += (text ? '\n' : '') + C.vttToText(await r.text());
      }
      if (!text.trim()) { noTranscript++; state.done[m.k] = { at: t.toISOString(), empty: true }; continue; }
      writeFileSync(path.join(dir, 'transkription.txt'), text.length > MAX_CHARS ? text.slice(0, MAX_CHARS) + '\n[Transkriptionen är förkortad.]' : text);
      // Lennox namn som de står i Klientdesk (Inställningar › Användare), annars som i kalendern.
      const team = new Map((cfg.team || []).filter(x => x && x.email && x.name).map(x => [lower(x.email), x.name]));
      const seen = new Set(), attendees = m.attendees.map(a => ({ ...a, name: team.get(a.email) || a.name })).filter(a => a.name && !seen.has(a.email || a.name) && seen.add(a.email || a.name)).map(a => ({ ...a, lennox: domains.has(String(a.email).split('@')[1]) }));
      const res = await claude({ prompt: C.notesPrompt({ client: m.client.name, subject: m.subject, start: m.start, end: m.end, attendees }), cwd: dir, env, tools: ['Read'], disallowed: [...NO_WEB, 'Glob', 'Grep', 'LS'], turns: 15, model: env.CLAUDE_NOTES_MODEL || '' });
      const p = C.parseNotesJson(res.text, attendees);
      const n = { title: m.subject, when: `${C.fLong(m.start)}, ${C.fT(m.start)}–${C.fT(m.end)}`, client: m.client.name, attendees: attendees.map(a => a.name).join(', '), ...p };
      const buf = await notesBuffer(n, tpl, t, log);
      const folder = m.client.notesFolder || cfg.notesFolder || 'Mötesanteckningar', name = C.notesName(m);
      const fid = await sp.ensureFolder(m.client.id, folder);
      const up = await g(`/drives/${sp.drive.id}/items/${fid}:/${encodeURIComponent(name)}:/content?@microsoft.graph.conflictBehavior=fail`, { method: 'PUT', body: new Uint8Array(buf), headers: { 'Content-Type': DOCX }, ok409: true });
      const doc = up.conflict ? (await g(`/drives/${sp.drive.id}/items/${fid}:/${encodeURIComponent(name)}?$select=webUrl`)).webUrl : up.webUrl;
      const list = (state.clients[m.client.name] ||= []);
      list.push({ id: m.k, subject: m.subject.slice(0, 200), start: m.start.toISOString(), end: m.end.toISOString(), doc, summary: p.summary,
        actions: p.actions.filter(a => a.lennox).map((a, i) => ({ id: `${m.k}-${i}`, title: a.what, owner: a.who, ownerEmail: domains.has(String(a.email).split('@')[1]) ? a.email : '', due: a.due })) });
      state.done[m.k] = { at: t.toISOString() };
      created++;
    } catch (err) { errors++; log(`Anteckningar för ett möte misslyckades: ${quiet(err.message || err)}`); }
    finally { rmSync(dir, { recursive: true, force: true }); }
  }
  log(`${created} nya mötesanteckningar${noTranscript ? `, ${noTranscript} möten utan transkription` : ''}${waiting ? `, ${waiting} väntar till nästa körning` : ''}, ${errors} fel.`);
  await save();
  return { meetings: meetings.size, created, errors, noTranscript, waiting };

  async function save() {
    const cut = new Date(t.getTime() - KEEP_DAYS * 864e5).toISOString();
    for (const [k, v] of Object.entries(state.done)) if (v.at < cut) delete state.done[k];
    for (const [n, xs] of Object.entries(state.clients)) { state.clients[n] = xs.filter(x => x.start >= cut).slice(-40); if (!state.clients[n].length) delete state.clients[n]; }
    state.updated = t.toISOString();
    await sp.writeJson('anteckningar.json', state);
  }
  async function lennoxTemplate(cfg) {
    if (!cfg.reportTemplate?.id) return null;
    try { const r = await g(`/drives/${sp.drive.id}/items/${encodeURIComponent(cfg.reportTemplate.id)}/content`, { json: false }); return Buffer.from(await r.arrayBuffer()); }
    catch { log('Lennox Word-mall gick inte att läsa – anteckningarna får Klientdesks layout.'); return null; }
  }
}
async function notesBuffer(n, tpl, now, log) {
  if (tpl) {
    try { return C.brandFill(PizZip, Docxtemplater, tpl, { label: 'Mötesanteckningar', title: n.title, subtitle: n.when, body: st => C.notesOoxml(n, st), data: { kund: n.client }, now }).generate({ type: 'nodebuffer', compression: 'DEFLATE' }); }
    catch { log('Lennox Word-mall gick inte att fylla i – anteckningarna fick Klientdesks layout.'); }
  }
  return docx.Packer.toBuffer(C.notesDoc(docx, n));
}

if (isMain(import.meta.url)) run().catch(err => { console.error(err.message || err); process.exit(1); });
