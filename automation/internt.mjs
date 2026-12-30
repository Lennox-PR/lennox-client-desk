// Klientdesk – delade interna möten.
// Körs av GitHub Actions (.github/workflows/internt.yml) några gånger om dagen på vardagar.
// Läser kalendrarna för alla användare i Klientdesk och sparar de interna möten (bara Lennox med) som någon har delat i
// _klientdesk/internt.json, där alla ser dem under Lennox internt. Ett möte är delat om någon har klickat på Dela med alla
// i Klientdesk (internal.shared i config.json: en hel serie eller ett enskilt möte) eller har satt Outlook-kategorin för
// delade möten på det (standard ”Lennox internt”). Privata möten och möten som hör till en kund tas aldrig med.
// Måndagsjobbet använder samma urval för den interna veckouppdateringen. Loggen innehåller bara antal.

import { C, readConfig, graphClient, mergeClients, isMain, hasJobLogin } from './lib.mjs';

const SEL = 'id,iCalUId,subject,start,end,isAllDay,isCancelled,sensitivity,attendees,organizer,categories,seriesMasterId,responseStatus';
const lower = x => String(x || '').trim().toLowerCase();
export const categoryOf = cfg => String(cfg?.internal?.category || C.INT_NAME).trim() || C.INT_NAME;

/* Kategorier är personliga i Outlook, så ett möte räknas som delat om någon av deltagarna har satt kategorin på sitt exemplar. */
export async function collectShared({ gAll, cfg, clients, from, to }) {
  const category = categoryOf(cfg), domains = C.internalDomains(cfg.team, cfg.internal?.domains);
  /* Delat i Klientdesk: enskilda möten känns igen på iCalUId i alla kalendrar, serier på seriens id i kalendern hos den som delade. */
  const shared = Object.values(cfg.internal?.shared || {});
  const uids = new Set(shared.flatMap(v => [v.uid, ...(v.occ || []).map(o => o.uid)]).filter(Boolean));
  const seriesBy = new Map();
  for (const v of shared) if (v.series && v.by) { const k = lower(v.by); if (!seriesBy.has(k)) seriesBy.set(k, new Set()); seriesBy.get(k).add(v.series); }
  const mailboxes = [...new Set((cfg.team || []).map(t => lower(t.email)).filter(Boolean))];
  const seen = new Map(); let fail = 0;
  for (const mb of mailboxes) {
    let raw;
    try { raw = await gAll(`/users/${encodeURIComponent(mb)}/calendarView?startDateTime=${from.toISOString()}&endDateTime=${to.toISOString()}&$top=200&$select=${SEL}&$orderby=start/dateTime`); }
    catch { fail++; continue; }
    for (const e of raw) {
      if (e.isCancelled || e.isAllDay || e.sensitivity === 'private' || e.responseStatus?.response === 'declined') continue;
      const ev = {
        id: e.id, uid: e.iCalUId || `${e.subject}|${e.start?.dateTime}`, key: e.seriesMasterId || e.id, subject: e.subject || '(Utan rubrik)',
        start: new Date(e.start.dateTime.slice(0, 19) + 'Z'), end: new Date(e.end.dateTime.slice(0, 19) + 'Z'),
        attendees: (e.attendees || []).map(a => ({ name: a.emailAddress?.name || a.emailAddress?.address || '', email: lower(a.emailAddress?.address) })),
        organizer: e.organizer?.emailAddress?.name || '', organizerEmail: lower(e.organizer?.emailAddress?.address), categories: e.categories || [],
      };
      const viaDesk = uids.has(ev.uid) || !!(e.seriesMasterId && seriesBy.get(mb)?.has(e.seriesMasterId));
      if (seen.has(ev.uid) || !(viaDesk || C.hasCategory(ev, category)) || !C.isInternalMeeting(ev, domains)) continue;
      if (C.clientOfAny({ ...ev, keys: [ev.key] }, clients, cfg.meetingMap)) continue;
      seen.set(ev.uid, ev);
    }
  }
  return { meetings: [...seen.values()].sort((a, b) => a.start - b.start), read: mailboxes.length, fail, category };
}

export async function run({ env = process.env, fetch = globalThis.fetch, now = () => new Date(), sleep = ms => new Promise(r => setTimeout(r, ms)), log = console.log } = {}) {
  const CD = readConfig(env.CONFIG_FILE || undefined);
  if (!hasJobLogin(env) || !CD.siteUrl) { log('Microsoft 365 är inte uppsatt än (AZURE_CLIENT_ID, federerad inloggning eller siteUrl i config.js saknas) – hoppar över.'); return { skipped: 'not-configured' }; }
  const { gAll, open } = graphClient({ env, fetch, sleep, CD });
  const { drive, root, readJson, writeJson } = await open();
  const cfg = (await readJson('config.json')) || {};
  if (!(cfg.team || []).some(t => t && t.email)) { log('Inga användare i Klientdesk än – hoppar över.'); return { skipped: 'no-users' }; }
  const folders = await gAll(`/drives/${drive.id}/items/${root.id}/children?$top=200&$select=id,name,folder,webUrl`);
  const clients = mergeClients(folders, cfg.clients || {});
  const from = now(); from.setHours(0, 0, 0, 0);
  const { meetings, read, fail, category } = await collectShared({ gAll, cfg, clients, from, to: C.addD(from, 15) });
  await writeJson('internt.json', {
    version: 1, updated: new Date().toISOString(), category,
    meetings: meetings.map(m => ({ uid: m.uid, subject: m.subject, start: m.start.toISOString(), end: m.end.toISOString(), organizer: m.organizer })),
  });
  log(`${read} kalendrar lästa${fail ? `, ${fail} gick inte att läsa (be IT lägga till dem i Klientdesk-gruppen, se README)` : ''}. ${meetings.length} delade interna möten sparade.`);
  return { meetings: meetings.length, read, fail };
}

if (isMain(import.meta.url)) {
  run().catch(e => { console.error('Fel: ' + e.message); process.exitCode = 1; });
}
