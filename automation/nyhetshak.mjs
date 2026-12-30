// Klientdesk – nyhetshak.
// Körs av GitHub Actions (.github/workflows/nyhetshak.yml) vardagar kl. 7 och 12. Varje kund körs bara på de tider
// som har valts för den (två gånger om dagen, varje vardag, måndag–onsdag–fredag eller en gång i veckan). Webbsökningen
// görs bara på morgonen utom för kunder med två gånger om dagen, och utan webbsökning används en mindre modell.
// För varje kund går Claude igenom nya artiklar om kundens omvärld från Retriever (sparade av media.mjs i
// _klientdesk/omvarld.json) och söker nyheter på webben, utifrån underlaget om kunden. Claude väljer ut det som
// kunden eller Lennox kan agera på, med en vinkel. Förslagen sparas i _klientdesk/nyhetshak.json, visas på kundsidan
// och postas i kundens Teams-kanal. Claude får varken filverktyg eller kundens dokument här, bara underlaget och
// artiklarnas rubrik och utdrag. Loggen innehåller bara antal, aldrig kundnamn eller rubriker.
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { C, readConfig, graphClient, mergeClients, isMain, hasJobLogin } from './lib.mjs';
import { runClaude, NO_WEB, NO_FILES } from './kalender.mjs';

const KEEP_DAYS = 14;
const hash = s => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);

export async function run({ env = process.env, fetch = globalThis.fetch, now = () => new Date(), sleep = ms => new Promise(r => setTimeout(r, ms)), log = console.log, claude = runClaude } = {}) {
  const CD = readConfig(env.CONFIG_FILE || undefined);
  if (!hasJobLogin(env) || !CD.siteUrl) { log('Microsoft 365 är inte uppsatt än (AZURE_CLIENT_ID, federerad inloggning eller siteUrl i config.js saknas) – hoppar över.'); return { skipped: 'not-configured' }; }
  if (!env.CLAUDE_CODE_OAUTH_TOKEN && !env.ANTHROPIC_API_KEY) { log('Ingen inloggning för Claude (CLAUDE_CODE_OAUTH_TOKEN eller ANTHROPIC_API_KEY) – hoppar över.'); return { skipped: 'no-claude' }; }
  const gc = graphClient({ env, fetch, sleep, CD }), { gAll } = gc;
  const sp = await gc.open();
  const cfg = (await sp.readJson('config.json')) || {};
  const folders = await gAll(`/drives/${sp.drive.id}/items/${sp.root.id}/children?$top=200&$select=id,name,folder,webUrl`);
  if (cfg.newsOff) { log('Nyhetshaken är avstängda i Klientdesk (Inställningar → Publicitet) – hoppar över.'); return { skipped: 'off' }; }
  let clients = mergeClients(folders, cfg.clients).filter(c => !c.hidden && c.news);
  if (env.KUND) clients = clients.filter(c => C.fold(c.name).includes(C.fold(env.KUND)));
  const [briefs, omv] = await Promise.all([sp.readJson('underlag.json').catch(() => null), sp.readJson('omvarld.json').catch(() => null)]);
  const res = (await sp.readJson('nyhetshak.json').catch(() => null)) || { version: 1, clients: {} };
  const state = (await sp.readJson('nyhetshak-state.json').catch(() => null)) || { version: 1, clients: {} };
  res.clients ||= {}; state.clients ||= {};
  const t = now(), nowIso = t.toISOString(), keepFrom = new Date(+t - KEEP_DAYS * 864e5).toISOString();
  const tz = env.TZ || 'Europe/Stockholm';
  const local = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' }).format(t);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(t).map(p => [p.type, p.value]));
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), am = +parts.hour < 10;
  const manual = /^(1|true|ja)$/i.test(env.MANUAL || ''); // körd för hand: alla kunder, med webbsökning där den är påslagen
  const smallModel = env.CLAUDE_NEWS_MODEL || 'haiku';
  const sinceText = iso => iso ? new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso)) : '';

  let found = 0, posted = 0, errors = 0, noBrief = 0, idx = 0, changed = false, ran = 0, webRuns = 0, notDue = 0;
  for (const c of clients) {
    idx++;
    const slot = manual ? { run: true, web: true } : C.newsSlot(c.newsFreq, dow, am);
    if (!slot.run) { notDue++; continue; }
    const web = slot.web && c.newsWeb;
    const brief = C.effectiveBrief(c, briefs?.clients?.[c.name]);
    if (!String(brief).trim()) { noBrief++; continue; }
    const st = state.clients[c.name] ||= {};
    const arts = (omv?.clients?.[c.name]?.items || []).filter(x => !st.last || x.at > st.last)
      .sort((a, b) => String(b.date || b.at).localeCompare(String(a.date || a.at))).slice(0, 40);
    if (!arts.length && !web) { st.last = nowIso; continue; }
    const prev = res.clients[c.name] ||= { items: [] };
    const dir = mkdtempSync(path.join(tmpdir(), 'nyhetshak-'));
    try {
      const prompt = C.newsPrompt({ client: c.name, brief, now: local, articles: arts, web, since: sinceText(st.lastWeb), disliked: c.newsNo, liked: c.newsYes, recent: prev.items.slice(0, 60) });
      // Webbverktyg bara när kunden ska ha webbsökning nu, och aldrig filverktyg. Utan webb räcker en mindre modell.
      const r = await claude({ prompt, cwd: dir, env, tools: web ? ['WebSearch', 'WebFetch'] : [], disallowed: web ? NO_FILES : [...new Set([...NO_FILES, ...NO_WEB])], turns: web ? 20 : 3, model: web ? '' : smallModel });
      ran++; if (web) { webRuns++; st.lastWeb = nowIso; }
      const words = C.clientWords(c);
      const seenUrl = new Set(prev.items.map(x => x.url).filter(Boolean)), seenTitle = new Set([...prev.items, ...c.newsNo].map(x => C.fold(x.title)));
      const picks = C.parseNewsJson(r.text, arts).filter(p => !(p.url && seenUrl.has(p.url)) && !seenTitle.has(C.fold(p.title)) && !C.mentions(words, p.title)).slice(0, 5)
        .map(p => ({ ...p, id: hash(p.url || C.fold(p.title)), at: nowIso }));
      prev.items = [...picks, ...prev.items].filter(x => x.at >= keepFrom).slice(0, 80);
      Object.assign(st, { last: nowIso, found: picks.length }); delete st.error;
      found += picks.length; changed = true;
      if (picks.length && c.newsPost && c.webhook) {
        if (!C.okWebhook(c.webhook)) log(`Kund ${idx}: webhooken är inte en adress för Teams-arbetsflöden – nyhetshaken postades inte.`);
        else {
          const link = CD.appUrl ? CD.appUrl.replace(/#.*$/, '') + '#c-' + c.slug : '';
          try {
            const p = await fetch(c.webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(C.webhookPayload(C.newsCard({ client: c, items: picks, link }))) });
            if (!p.ok) throw new Error(`webhooken svarade ${p.status}`);
            posted++;
          } catch (e) { errors++; log(`Kund ${idx}: nyhetshaken kunde inte postas (${e.message}).`); }
        }
      }
      log(`Kund ${idx}: Claude gick igenom ${arts.length} ${arts.length === 1 ? 'ny artikel' : 'nya artiklar'} från bevakningen${web ? ' och sökte på webben' : ''} och föreslår ${picks.length} ${picks.length === 1 ? 'nyhetshak' : 'nyhetshak'}.`);
    } catch (e) { errors++; st.error = String(e.message).slice(0, 200); log(`Kund ${idx}: Claude kunde inte leta nyhetshak (${st.error}).`); }
    finally { rmSync(dir, { recursive: true, force: true }); }
  }
  if (changed) { res.updated = nowIso; await sp.writeJson('nyhetshak.json', res); }
  state.updated = nowIso;
  await sp.writeJson('nyhetshak-state.json', state);
  log(`${ran} ${ran === 1 ? 'körning' : 'körningar'} med Claude, varav ${webRuns} med webbsökning. ${found} nyhetshak, ${posted} ${posted === 1 ? 'kund' : 'kunder'} fick dem i Teams. ${notDue} ${notDue === 1 ? 'kund' : 'kunder'} väntar till sin nästa tid, ${noBrief ? `${noBrief} utan underlag, ` : ''}${errors} fel.`);
  return { found, posted, errors, noBrief, ran, webRuns, notDue };
}

if (isMain(import.meta.url)) {
  run().then(r => { if (r?.errors) process.exitCode = 1; }).catch(e => { console.error('Fel: ' + e.message); process.exitCode = 1; });
}
