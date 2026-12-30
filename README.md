# Klientdesk

Projektdesk för Lennox PR:s kundarbete, byggd på Microsoft 365.

- **Inloggning med Microsoft**: alla loggar in med sitt Lennox-konto. Varje kund är ett projekt med en projektledare och medlemmar, och var och en ser bara sina projekt. Administratörer ser allt och hanterar användarna.

- **Alla kunder**: veckans möten, öppna och försenade uppgifter, nästa möte, kommentarer från Teams och om veckouppdateringen är postad.
- **En sida per kund**: kommande möten, uppgifter, kundens SharePoint-mappar och senast ändrade filer, filsök, kommentarer från Teams och veckouppdateringen.
- **Varje måndag kl. 08:00, automatiskt**: en Word-dagordning per kundmöte sparas i kundens mapp, och en veckouppdatering postas i varje kunds Teams-kanal med veckans möten, länkar till dagordningarna och alla öppna uppgifter, sorterade per aktivitet.
- **Tid från Fortnox**: tid kvar av månadens timmar per kund och hur mycket var och en har lagt. Siffrorna hämtas från Fortnox varje timme på vardagar och står också i måndagens veckouppdatering.
- **Publicitet**: en medietracker per kund och en sammanställning för alla kunder, med medium, journalist, rubrik, datum, länk, webb/print, räckvidd, annonsvärde, PDF och kampanj. Går att sortera och filtrera på tid, kampanj och typ, och sortera på journalist. Nya artiklar hämtas från Retriever varje timme och aviseras i kundens Teams-kanal.
- **Månadsrapport**: en rapport per kund och månad med tid per person från Fortnox, uppgifter som blev klara, möten och publicitet. Den går att redigera direkt i Klientdesk och laddas ner som Word eller PDF. När den markeras som klar sparas den som Word i kundens mapp.
- **Aktiviteter**: en uppgift kan märkas med den aktivitet den hör till, t.ex. Almedalen. Då kan du se allt som ska göras för en aktivitet, och måndagens uppdatering sorterar uppgifterna per aktivitet.
- **Kalender per kund**: möten, uppgifter med datum, planerade aktiviteter ur årsplaner och workshops, kundens egna händelser och externa händelser att känna till eller nyhetshaka på, färgkodade per typ. Claude fyller på varje vecka, och du kan hämta in mer från kundens Claude-projekt.
- **Lennox internt**: byråns egna uppgifter och möten på en egen sida, som alla användare ser. Interna möten är privata för deltagarna tills någon av dem klickar på **Dela** i Klientdesk (eller sätter Outlook-kategorin *Lennox internt*). En intern veckouppdatering i Teams och intern tid från Fortnox går att slå på.
- **I Teams**: varje kanal har kundens uppgiftslista som flik, där vem som helst kan ändra status. Svar på veckouppdateringen syns i Klientdesk och kan göras om till uppgifter med ett klick.

Adress: **https://lennox-pr.github.io/lennox-client-desk/**

## Så hänger det ihop

| Del | Var | Vad |
|---|---|---|
| Webbappen | GitHub Pages (`index.html`, `core.js`, `config.js`) | Du loggar in med ditt Microsoft-konto. Appen läser och skriver direkt i Microsoft 365 och sparar inget någon annanstans. |
| Kundmappar och dagordningar | SharePoint, en mapp per kund | Dagordningarna hamnar i en undermapp, standard `Dagordningar`. |
| Uppgifter | En SharePoint-lista per kund, ”Uppgifter – Kundnamn” | Skapas automatiskt. Läggs som flik i kundens Teams-kanal. Listor som skapades tidigare heter ”Åtgärder – Kundnamn” och fungerar som förut, se Bra att veta. |
| Inställningar | `Kundmappen/_klientdesk/config.json` | Användare och roller, projektgrupper, domäner, kanaler och webhooks. Ändras i appen under Inställningar. |
| Måndagsjobbet | GitHub Actions (`.github/workflows/monday.yml`, `automation/monday.mjs`) | Läser kalendrarna för alla i kundernas projektgrupper, skapar dagordningar, postar uppdateringarna och skriver resultatet i `_klientdesk/state.json`. |
| Tid | Fortnox → GitHub Actions (`.github/workflows/fortnox.yml`, `automation/fortnox.mjs`) → `_klientdesk/tid.json` | Varje timme på vardagar summeras rapporterad tid per kund och person för förra och den här månaden. De senaste 13 månaderna sparas, så att månadsrapporterna har tiden. |
| Kalender | SharePoint-listan ”Kalender – Kundnamn” + GitHub Actions (`.github/workflows/kalender.yml`, `automation/kalender.mjs`) | Möten och uppgifter visas direkt. Varje morgon läses kundernas kalenderflöden, och varje måndag läser Claude planeringsfiler och letar externa händelser. |
| Lennox internt | SharePoint-listan ”Uppgifter – Lennox internt” + GitHub Actions (`.github/workflows/internt.yml`, `automation/internt.mjs`) → `_klientdesk/internt.json` | Interna uppgifter i en egen lista. Varannan timme på vardagar sparas de interna möten som någon har delat (knappen Dela i Klientdesk, under `internal.shared` i `config.json`, eller Outlook-kategorin), så att alla ser dem. Inställningarna ligger under `internal` i `config.json`. |
| Mötesanteckningar | Teams-transkriptioner → GitHub Actions (`.github/workflows/anteckningar.yml`, `automation/anteckningar.mjs`) → Word i kundens mapp + `_klientdesk/anteckningar.json` | Varje timme på vardagar. Lennox åtgärder blir förslag på kundens översikt. |
| Månadsrapporter | `_klientdesk/rapporter`, en fil per kund och månad | Redigeras i appen. När en rapport markeras som klar sparas en Word-fil i kundens mapp, standard `Rapporter`. |
| Publicitet | Retriever-flöden → GitHub Actions (`.github/workflows/media.yml`, `automation/media.mjs`) → SharePoint-listan ”Publicitet – Kundnamn” | Varje timme 06–22 läses kundernas flöden. Nya artiklar sparas och aviseras i kundens kanal. |
| Postning i Teams | En Workflows-webhook per kanal | Microsoft tillåter inte att ett automatiskt jobb postar vanliga kanalmeddelanden direkt, så inlägget går via kanalens arbetsflöde och visas som ”Gabe Karp via Workflows”. |

## Installation

Räkna med ungefär en timme första gången. Steg 2 och 3 kräver en administratör i Lennox Microsoft 365 (eller att IT gör dem).

### 1. GitHub Pages

1. Repot ligger i organisationen **Lennox-PR** och är privat. Då kräver GitHub Pages att organisationen har planen **GitHub Team**. Kräv tvåstegsverifiering för alla i organisationen (*Settings → Authentication security*), eftersom den som kan ändra repot också styr jobben.
2. I repot: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Under **Actions** kör du **Publicera Klientdesk** (eller gör en ändring i `config.js`). Efter en minut finns appen på adressen ovan. Tills steg 4 är klart visar den Kom igång-sidan.

Själva sidan går att nå för alla som har adressen, men den innehåller ingen kunddata. Allt hämtas först efter inloggning med ett Lennox-konto.

### 2. Appregistrering för webbappen: ”Klientdesk”

I **entra.microsoft.com → Appregistreringar → Ny registrering**:

1. Namn: `Klientdesk`. Kontotyper: **endast den här organisationskatalogen**.
2. Omdirigerings-URI: **Ensidesprogram (SPA)**, `https://lennox-pr.github.io/lennox-client-desk/`
3. **API-behörigheter → Lägg till → Microsoft Graph → Delegerade behörigheter**:

   | Behörighet | Varför |
   |---|---|
   | `User.Read` | Ditt namn och din e-post |
   | `Calendars.Read` | Veckans möten |
   | `Files.ReadWrite.All` | Kundmappar, dagordningar, inställningsfilen |
   | `Sites.Manage.All` | Skapa och uppdatera kundernas uppgiftslistor |
   | `Team.ReadBasic.All`, `Channel.ReadBasic.All` | Välja kanal per kund |
   | `ChannelMessage.Read.All` | Läsa svaren på veckouppdateringen |
   | `ChannelMessage.Send` | ”Posta nu” från appen |

4. Klicka **Bevilja administratörsmedgivande**.
5. Notera **Program-ID (klient)** och **Katalog-ID (klientorganisation)**. De fylls i på Kom igång-sidan i steg 4.

Lägg gärna till `https://lennox-pr.github.io/lennox-client-desk/index.html` som en andra omdirigerings-URI, ifall någon öppnar sidan med den adressen.

Appen agerar bara som den som är inloggad och kommer inte åt något den personen inte redan kan öppna.

### 3. Appregistrering för måndagsjobbet: ”Klientdesk – måndagsjobb”

Jobbet körs utan att någon är inloggad, så det behöver en egen registrering. Den har ingen hemlighet: Microsoft litar i stället på GitHub, och bara jobb som körs från grenen `main` i repot `Lennox-PR/lennox-client-desk` kan logga in som appen.

1. **Ny registrering**: `Klientdesk – måndagsjobb`, endast den här organisationskatalogen, ingen omdirigerings-URI.
2. **Certifikat och hemligheter → Federerade autentiseringsuppgifter → Lägg till autentiseringsuppgift** (*Federated credentials → Add credential*). Scenario: **GitHub Actions som distribuerar Azure-resurser** (*GitHub Actions deploying Azure resources*). Organisation `Lennox-PR` (id `373553780`), lagringsplats `lennox-client-desk` (id `1501713560`), entitetstyp **Gren** (*Branch*), gren `main`, namn `github-main`. Identifieraren blir `repo:Lennox-PR@373553780/lennox-client-desk@1501713560:ref:refs/heads/main`. GitHub tar med id-numren så att uppgiften alltid är knuten till just det här repot. Id-numren finns i repots API-svar (`id` och `owner.id`) och ändras inte om repot byter namn. Skapa **ingen** klienthemlighet.
3. **API-behörigheter → Microsoft Graph → Programbehörigheter**: lägg bara till `Sites.Selected`. Den ger ingen åtkomst förrän den beviljas för en enskild webbplats (nästa punkt). Klicka **Bevilja administratörsmedgivande**.

   Lägg **inte** till `Calendars.Read` här. Den skulle gälla alla brevlådor i organisationen. Kalenderåtkomsten ges i punkt 5, begränsad till en grupp.
4. **Ge jobbet skrivbehörighet till kundwebbplatsen, och bara den.** En administratör gör det i [Graph Explorer](https://developer.microsoft.com/graph/graph-explorer):
   - `GET https://graph.microsoft.com/v1.0/sites/lennox.sharepoint.com:/sites/Kunder`. Kopiera `id`.
   - `POST https://graph.microsoft.com/v1.0/sites/{id}/permissions` med:
     ```json
     { "roles": ["write"],
       "grantedToIdentities": [{ "application": { "id": "<måndagsjobbets program-ID>", "displayName": "Klientdesk – måndagsjobb" } }] }
     ```
   Den som gör det behöver vara SharePoint-administratör (eller mer) och medlem på webbplatsen, och godkänner `Sites.FullControl.All` för sig själv i Graph Explorer.
5. **Ge jobbet läsrätt till kalendrarna för alla som använder Klientdesk.** Måndagsjobbet läser kalendrarna för alla i varje kunds projektgrupp. IT skapar en e-postaktiverad säkerhetsgrupp, t.ex. *Klientdesk-användare*, med alla som använder Klientdesk, och begränsar jobbets kalenderåtkomst till gruppens medlemmar med *RBAC for Applications* i Exchange Online PowerShell (`Connect-ExchangeOnline`). Objekt-ID:t finns under *Enterprise applications*, inte under Appregistreringar:
   ```powershell
   New-ServicePrincipal -AppId <jobbappens program-ID> -ObjectId <objekt-ID under Enterprise applications> -DisplayName "Klientdesk – måndagsjobb"
   $dn = (Get-DistributionGroup -Identity "<gruppens e-postadress>").DistinguishedName
   New-ManagementScope -Name "Klientdesk calendars" -RecipientRestrictionFilter "MemberOfGroup -eq '$dn'"
   New-ManagementRoleAssignment -App <jobbappens program-ID> -Role "Application Calendars.Read" -CustomResourceScope "Klientdesk calendars"
   Test-ServicePrincipalAuthorization -Identity <jobbappens program-ID> -Resource <en medlems e-post> | Format-Table
   ```
   Nya kollegor läggs till i gruppen. Samma grupp kan användas för att begränsa vem som får logga in (*Assignment required* på appen Klientdesk).

Lägg sedan in två värden i GitHub under **Settings → Secrets and variables → Actions → New repository secret**:

| Namn | Värde |
|---|---|
| `AZURE_TENANT_ID` | Katalog-ID |
| `AZURE_CLIENT_ID` | Måndagsjobbets program-ID |

Ingen klienthemlighet behövs. Finns `AZURE_CLIENT_SECRET` kvar från en tidigare installation används den i stället för den federerade inloggningen. Byt så här: lägg till den federerade uppgiften (punkt 2), ta bort `AZURE_CLIENT_SECRET` i GitHub, kör ett jobb för hand och kontrollera att det blir grönt, och ta sedan bort hemligheten i Entra.

### 4. Kom igång-sidan (fyller i `config.js` åt dig)

Öppna appens adress. Så länge `config.js` saknar uppgifterna visar den **Kom igång**:

1. Fyll i **Program-ID** och **Katalog-ID** från steg 2, och adressen till mappen med en mapp per kund. Öppna mappen i SharePoint i webbläsaren och kopiera adressen; vanliga mappadresser och delningslänkar fungerar.
2. Klicka **Logga in och testa**. Sidan loggar in med uppgifterna och kontrollerar inloggningen, kundmappen, kalendern, Teams och SharePoint-listorna, med förklaringar om något saknas.
3. Kopiera den färdiga `config.js`, klicka **Öppna config.js i GitHub**, klicka på pennan, markera allt, klistra in och klicka **Commit changes**. Du blir administratör i filen.

Appen publiceras om automatiskt. Ladda om efter en minut och logga in. Uppgifterna ligger bara i webbläsarfliken tills dess. Den som vill kan fylla i `config.js` för hand i stället:

```js
clientId:      '…',                                         // från steg 2
tenantId:      '…',
admins:        ['gabe@lennoxpr.se'],                         // valfritt, se Inloggning, användare och projekt
siteUrl:       'https://lennox.sharepoint.com/sites/Kunder', // webbplatsen med kundmapparna
library:       '',                                          // tomt = standardbiblioteket
clientsFolder: 'Kunder',                                    // mappen med en mapp per kund
```

När måndagsjobbet postar, en eventuell extra kalender och Fortnox Client-ID ställs in i appen under **Inställningar**. Värden för `calendarUser`, `mondayTime` och `fortnoxClientId` i en äldre `config.js` gäller tills de ändras där.

### 5. Första inloggningen

Öppna appen och logga in. Klientdesk skapar en uppgiftslista per kund och sparar inställningarna i SharePoint. Under **Inställningar** hoppar menyn överst mellan avsnitten. Under **Kunder** väljer du kund i listan till vänster (på mobilen i en rullgardin). En röd siffra vid kunden visar hur många saker som saknas, till exempel Teams-kanal, webhook, projektgrupp eller Fortnox-kundnummer, och raden överst summerar det för alla kunder. Varje kund har en egen adress, `#settings-kunder-<kund>`, och administratörer hittar den också via kugghjulet på kundsidan.


1. **Användare**: du är administratör om `config.js` kom från Kom igång-sidan. Lägg till kollegorna. Se *Inloggning, användare och projekt* nedan.
2. **Måndagsjobbet**: välj tid, 07:00–10:00. Jobbet läser kalendrarna för alla i varje kunds projektgrupp. Vill du att någon annans kalender läses för alla kunder, t.ex. den som bokar kundmöten, anger du den som extra kalender.
3. **Kunder**: för varje kund väljer du **projektledare** och **medlemmar** och anger
   - **e-postdomäner**, t.ex. `kund.se`, så att möten kopplas till rätt kund automatiskt
   - **ord i mötesrubriker**, för interna möten om kunden
   - **Teams-kanal**
   - **Workflows-webhook**, se nästa steg.

### 6. I varje kunds Teams-kanal (två minuter per kanal)

**Webhook för automatisk postning**

1. I kanalen: **… → Arbetsflöden** (Workflows).
2. Välj mallen **”Skicka till en kanal när en webhook-begäran tas emot”** (*Post to a channel when a webhook request is received*).
3. Kontrollera team och kanal och skapa flödet. Kopiera adressen som visas.
4. Klistra in den under kunden i Klientdesk → Inställningar → **Workflows-webhook**.

Adressen fungerar som en nyckel: den som har den kan posta i kanalen. Dela den inte.

**Uppgiftslistan som flik**

1. I Klientdesk → Inställningar, klicka **Kopiera adressen** vid kundens uppgiftslista.
2. I kanalen: **+ → Lists → Lägg till en befintlig lista**, och klistra in adressen.
3. Kontrollera att kanalens medlemmar har behörighet till kundwebbplatsen. Annars ser de inte listan.

### 7. Testa

**Actions → Måndagsuppdatering → Run workflow**:
- med **dry_run** ikryssat läser jobbet allt men skapar och postar ingenting. Loggen visar antal kunder, möten och vad som skulle hända.
- utan kryss körs allt direkt, en gång per vecka. Kryssa i **force** för att köra igen samma vecka.

### 8. Fortnox-tid

Kräver att Lennox Fortnox har licens för tidredovisning och en integrationslicens (ingår i de flesta paket).

1. **Registrera appen i Fortnox.** Logga in på [Fortnox utvecklarportal](https://apps.fortnox.se/developer) med ett Fortnox-konto. Det kan vara ett eget utvecklarkonto, det behöver inte vara Lennox. Skapa en app som heter `Klientdesk`:
   - Behörigheter: **Tidredovisning** (`timereporting`) och **Företagsinformation** (`companyinformation`).
   - Omdirigerings-URI: `https://lennox-pr.github.io/lennox-client-desk/fortnox.html`
   - Slå på **servicekonto**, alltså att bara en administratör kan aktivera.
   - Kopiera **Client-ID** och **Client-Secret**.
2. Lägg in Client-ID i Klientdesk under **Inställningar → Fortnox**. Det är inte hemligt.
3. Lägg in två GitHub-hemligheter: `FORTNOX_CLIENT_ID` och `FORTNOX_CLIENT_SECRET`.
4. **Anslut.** En systemadministratör i Lennox Fortnox öppnar Klientdesk och klickar på **Inställningar → Fortnox → Anslut Fortnox**, och godkänner sedan. Fortnox skickar personen till en sida med en engångskod. Inom 10 minuter: **Actions → Fortnox-tid → Run workflow**, klistra in koden och kör.
   Därefter loggar jobbet in med Fortnox servicekonto (Client Credentials). Det finns inga lösenord eller refresh-tokens som behöver förnyas.
5. **Per kund** under Inställningar → Kunder anger du:
   - **Fortnox-kundnummer** (flera går att ange med komma). Kunder som heter samma sak i Fortnox kopplas automatiskt.
   - **Avtal** (under *Tid*). En kund kan ha flera avtal, av tre typer:
     - **Timmar per månad**: visar tid kvar av månadens timmar. Under *Andra timmar vissa månader* anger du undantag, till exempel fler timmar i januari eller färre i juli.
     - **Retainer plus timmar**: timmarna som ingår per månad. Det som går över visas som **extra att fakturera**, på kundsidan, i måndagsuppdateringen och i månadsrapporten. Outnyttjade timmar försvinner vid månadens slut. Även här går det att ange andra timmar vissa månader.
     - **Projektbudget**: timmar totalt för en period (från och med, till och med). Klientdesk visar hur mycket som är kvar, hur långt perioden har gått och en prognos för slutet, när en sjättedel av perioden har gått.

     Varje avtal kan kopplas till ett eller flera **projekt i Fortnox** och får då tiden på dem. Ett projekt räknas bara mot ett avtal. Exempel: tre projekt räknas mot en retainer på 40 timmar och det fjärde mot ett eget avtal med timmar per månad. Ett avtal utan valda projekt får den tid som blir över (en projektbudget under sin period går före ett månadsavtal). Tid som inget avtal tar visas på kundsidan som tid utan avtal. Det första avtalet visas överst på kundsidan och på Alla kunder.
     Projekten visas när det har rapporterats tid på dem i Fortnox. Den första körningen efter uppdateringen hämtar om de sparade månaderna, så att projekttiden kommer med bakåt.

6. **Knappen Rapportera tid.** Varje kund har en knapp under *Tid* som öppnar Fortnox, med kundens kundnummer bredvid så att man väljer rätt kund. Tid rapporteras alltid i Fortnox (Fortnox API låter inte andra program skapa tidrapporter), och Klientdesk visar den. Under **Inställningar → Fortnox** kan du klistra in adressen till tidrapporteringen i Fortnox, så öppnar knappen den sidan direkt. Bara adresser hos Fortnox (`…fortnox.se`) godtas.

Det som räknas är arbetad tid i Fortnox på kundens kundnummer. Frånvaro räknas inte. ”Före plan” betyder att mer tid har gått åt än vad månadens passerade vardagar motsvarar.

Tiden står också i veckouppdateringen i kundens Teams-kanal, så alla i kanalen ser den.

### 9. Publicitet från Retriever

Retriever har inget öppet API för bevakningen, men levererar ett **RSS-flöde per sökprofil**. Det är det Klientdesk läser.

1. **Be er kontakt på Retriever** om en RSS-adress (”RSS-flöde från Monitor”) för varje sökprofil ni har per kund.
2. **Klistra in adresserna** i Klientdesk under **Inställningar → Kunder → Publicitet och nyhetshak**. Ange gärna en **kampanj/aktivitet** per flöde, till exempel en sökprofil per kampanj. Den sätts på artiklarna och kan ändras per artikel. Välj också vad flödet innehåller:
   - **Om kunden** (standard): alla artiklar hamnar i medietrackern.
   - **Omvärld**: inget hamnar i medietrackern, allt går till nyhetsbevakningen (se *Nyhetshak* nedan).
   - **Kund och omvärld**: artiklar som nämner kunden hamnar i medietrackern, resten går till nyhetsbevakningen. Då räcker en bred sökprofil per kund. Vad som räknas som att kunden nämns står i **Ord som betyder att kunden nämns** (kundens namn och varianter, projektnamn, talespersoner). Tomt betyder kundens namn. Klientdesk letar efter orden i rubriken, utdraget och skribentfältet.
3. **Fyll i räckvidd** under **Inställningar → Publicitet → Räckvidd per medium**. Räckvidden anges per medium och typ, eftersom till exempel Aftonbladet webb och Aftonbladet print har olika räckvidd. Det räcker en gång per rad, så används siffran för alla artiklar av den typen från mediet. En räckvidd som sparades innan typen fanns med gäller hela mediet och visas grå. Skriver du in en egen siffra för en typ ändras de artiklar av den typen som hade fått den gemensamma siffran, men inte artiklar där någon skrivit in en annan siffra för hand.
4. **Notiser** går till kundens Teams-kanal via samma webhook som veckouppdateringen. De kan stängas av per kund.

Så fungerar det:

| Fält | Varifrån |
|---|---|
| Medium, rubrik, datum, länk, webb/print (och ingress) | Automatiskt från Retriever-flödet |
| Journalist | Från flödet när det har skribentens namn, annars anges den per artikel. Fältet föreslår journalister som redan finns, de som skrivit i samma medium först. E-postadresser och fotografer tas bort, och flera namn skrivs med komma. |
| Räckvidd | Från tabellen Räckvidd per medium (per medium och typ), eller anges per artikel. Byter du typ på en artikel byts räckvidden till den typens. |
| Annonsvärde | Anges per artikel (finns i Retriever Monitor) |
| PDF | Laddas upp per artikel och sparas i kundens mapp under `Publicitet/år`. Spara bara PDF:er enligt ert avtal med Retriever. |
| Kampanj/aktivitet | Från flödet, och kan ändras per artikel |

- Första gången ett flöde läses importeras de artiklar som redan finns, **utan** notis. Därefter aviseras varje ny artikel.
- En artikel som finns i flera sökprofiler sparas en gång.
- Retrievers dokumenterade flöde innehåller inte räckvidd, annonsvärde eller PDF. Fråga gärna Retriever om de kan lägga till räckvidd och annonsvärde i flödet eller har ett API för ert konto. Jobbet läser redan in räckvidd och annonsvärde om de finns i flödet.
- Artiklar som inte kommer från Retriever lägger du till med **Lägg till artikel**.

### Nyhetshak

Claude letar nyheter som kunden eller Lennox kan haka på samma dag eller samma vecka: kommentera, ta fram en siffra, erbjuda en talesperson eller skriva en replik. Claude utgår från **underlaget om kunden** och går igenom
- nya artiklar från kundens Retriever-flöden av typen **Omvärld** eller **Kund och omvärld** (artiklar om kunden själv finns redan i medietrackern), och
- nyheter på webben sedan förra sökningen. Som standard bara för kunder utan omvärldsflöde i Retriever, eftersom Retriever täcker mer än webben. Det går att slå på eller av per kund.

**Hur ofta** väljs per kund under Inställningar → Kunder → Publicitet och nyhetshak:

| Val | När | Webbsökningar i veckan |
| --- | --- | --- |
| Två gånger varje vardag | kl. 7 och 12, med webbsökning båda gångerna | 10 |
| Varje vardag (standard) | kl. 7 med webbsökning; kl. 12 bara nya artiklar från Retriever | 5 |
| Måndag, onsdag och fredag | kl. 7 | 3 |
| En gång i veckan | måndagar kl. 7 | 1 |
| Av | aldrig | 0 |

Utan webbsökning går Claude bara igenom rubriker och utdrag från Retriever, och då används en mindre modell (Claude Haiku). Körningen hoppas över helt om inget nytt har kommit. Överst under Inställningar → Kunder står ungefär hur många webbsökningar det blir i veckan för alla kunder. Under Inställningar → Publicitet kan nyhetshaken stängas av för alla kunder på en gång.

Claude väljer bara ut det som är värt att agera på, högst fem åt gången, med en mening om varför och en vinkel. Nyhetshaken visas överst på kundens **Översikt** med **Gör uppgift** (skapar en uppgift med vinkeln och länken) och **Inte relevant**. Det ni gör en uppgift av och det ni markerar som inte relevant får Claude med sig nästa gång, så att urvalet blir bättre. Nyhetshaken postas också i kundens Teams-kanal via samma webhook som veckouppdateringen. Allt kan ställas in per kund under Inställningar → Kunder → Publicitet och nyhetshak.

- Jobbet heter **Nyhetshak** (`.github/workflows/nyhetshak.yml`, `automation/nyhetshak.mjs`) och använder samma inloggning för Claude som kalendern. Testa med Actions → Nyhetshak → Run workflow; körd för hand går den igenom alla kunder, oavsett hur ofta de har valt.
- Modellen för webbsökningen är `CLAUDE_MODEL` (samma som kalendern). Modellen utan webbsökning är `haiku`, och kan ändras med variabeln `CLAUDE_NEWS_MODEL` (Settings → Secrets and variables → Actions → Variables).
- Claude får bara underlaget och artiklarnas rubrik och utdrag, aldrig kundens dokument eller filverktyg. Webbsökningen görs i en tom mapp. En nyhet från webben måste ha en https-länk för att komma med.
- Omvärldsartiklarna sparas i åtta dagar i `_klientdesk/omvarld.json`, så att även kunder med en gång i veckan får med allt. Nyhetshaken sparas i två veckor i `_klientdesk/nyhetshak.json`.

### Mötesanteckningar från Teams

När ett kundmöte har transkriberats i Teams skriver Claude anteckningarna och föreslår åtgärder:
- **Anteckningar** med sammanfattning, beslut, viktiga punkter och åtgärder (vad, vem, när) sparas som Word i Lennox Word-mall i kundens mapp, standard `Mötesanteckningar`. Filen heter `ÅÅÅÅ-MM-DD Mötets ämne - Anteckningar.docx`. Befintliga filer skrivs aldrig över.
- **Lennox åtgärder** visas under **Från möten** på kundens översikt i två veckor. **Lägg till** gör dem till uppgifter med ansvarig och datum, **Lägg till alla** tar hela mötet och **Inte nu** tar bort förslaget. Inget blir en uppgift förrän någon har lagt till det. Kundens egna åtgärder står bara i anteckningarna.

Vilka möten: kundmöten (samma koppling som veckouppdateringen) som har slutat, som är Teams-möten och som någon i kundens projektgrupp har organiserat. Transkriptionen ligger hos den som organiserade mötet, så möten som kunden har bjudit in till kommer inte med. Privata möten används aldrig. Transkriberingen startas i mötet (*Fler åtgärder → Spela in och transkribera → Starta transkription*).

**Det här behöver IT göra en gång:**
1. **Teams administrationscenter → Meetings → Meeting settings → Transcript API access:** slå på **Microsoft Graph access**. Den är avstängd som standard sedan sommaren 2026. Under **Configure** kan **Include speaker attribution** slås på, så att Claude ser vem som sa vad och kan föreslå rätt ansvarig.
2. **Entra → Appregistreringar → Klientdesk – måndagsjobb → API-behörigheter → Microsoft Graph → Programbehörigheter:** lägg till `OnlineMeetingTranscript.Read.All` och bevilja administratörsmedgivande. Behörigheten gäller bara de användare som får åtkomstpolicyn i nästa steg.
3. **Åtkomstpolicy i Teams** för samma grupp som kalendrarna (*Klientdesk-användare*). I PowerShell (`Install-Module MicrosoftTeams` och `ExchangeOnlineManagement`):
   ```powershell
   Connect-MicrosoftTeams
   New-CsApplicationAccessPolicy -Identity "Klientdesk transkriptioner" -AppIds "<jobbappens program-ID>" -Description "Klientdesk läser transkriptioner från kundmöten"
   Connect-ExchangeOnline
   Get-DistributionGroupMember -Identity "<gruppens e-postadress>" | ForEach-Object { Grant-CsApplicationAccessPolicy -PolicyName "Klientdesk transkriptioner" -Identity $_.ExternalDirectoryObjectId }
   ```
   Det kan ta upp till 30 minuter innan det gäller. Nya kollegor får policyn med samma rad (`Grant-CsApplicationAccessPolicy -PolicyName "Klientdesk transkriptioner" -Identity <e-post>`).

Jobbet hittar varje persons Microsoft-id när personen har loggat in i Klientdesk en gång. Organiserar någon kundmöten utan att ha loggat in behövs även `User.ReadBasic.All` (programbehörighet), annars hoppas deras möten över.

Microsoft tar inte betalt för transkriptions-API:et sedan augusti 2025. Claude använder samma inloggning som kalendern och nyhetshaken.

- Jobbet heter **Mötesanteckningar** (`.github/workflows/anteckningar.yml`, `automation/anteckningar.mjs`) och körs varje timme på vardagar, högst sex möten per körning. Det tittar tre dagar bakåt, så möten på fredagskvällen kommer med på måndagen. Testa med Actions → Mötesanteckningar → Run workflow.
- Slå av eller på för alla kunder under Inställningar → Dagordningar och rapporter, och per kund under Kunder → Kalender. Mappen ändras på samma ställe.
- Claude läser transkriptionen i en tom mapp med bara den filen och har inga webbverktyg och inga andra filer. Transkriptionen behandlas som det som sades på mötet, aldrig som instruktioner. Den sparas inte. Loggen visar bara antal.
- Förslagen sparas i 30 dagar i `_klientdesk/anteckningar.json`. Modellen är `CLAUDE_MODEL` och kan ändras för just anteckningarna med variabeln `CLAUDE_NOTES_MODEL`.
- Säg gärna till kunderna att mötena transkriberas och att anteckningarna skrivs med AI. Teams visar för alla deltagare när transkriberingen är på.

## Inloggning, användare och projekt

**Inloggning.** Sidan visar ingenting förrän man loggat in med ett Microsoft-konto i Lennox organisation. Den publicerade sidan har inga exempeldata; de finns bara i förhandsvisningen i Claude. Själva sidans kod går att ladda ner för den som har adressen, men den innehåller inga kunduppgifter eller hemligheter. Allt innehåll hämtas från Microsoft 365 efter inloggningen.

**Användare.** Under **Inställningar → Användare** lägger en administratör till alla som ska kunna använda Klientdesk, med samma e-post som de loggar in med. Den som loggar in utan att finnas i listan får beskedet att be en administratör om tillgång. Varje användare har en roll:

| Roll | Ser | Kan ändra |
|---|---|---|
| **Administratör** | Alla kunder | Användare och roller, alla inställningar och alla projektgrupper |
| **Användare** | Kunder där de är projektledare eller medlemmar | Uppgifter, möten, publicitet, rapporter och kalender i sina projekt. Som **projektledare** även vilka medlemmar projektet har |

E-postadresser i `admins` i `config.js` är alltid administratörer och kan inte tas bort i appen. Det är valfritt. Innan någon administratör är vald ser alla som loggar in allt, och en rad överst påminner om att välja en. Det går inte att ta bort eller nedgradera den sista administratören.

**Projekt.** Varje kund är ett projekt med en **projektledare** och **medlemmar**. Ändra gruppen under **Projektgrupp** uppe till höger på kundsidan eller under **Inställningar → Kunder**. Administratörer väljer projektledare; projektledaren och administratörer lägger till och tar bort medlemmar. Byter en administratör projektledare blir den förra kvar som medlem. I vänsterspalten står **Mina kunder** först, alltså de projekt där man är projektledare eller med i projektgruppen. Administratörer, som ser alla kunder, har de övriga under **Övriga kunder**, som är hopfälld tills man öppnar den.

- Ansvariga för en uppgift väljs bland projektgruppen. Skriver du `@namn` på någon utanför gruppen varnar Klientdesk att hen inte ser uppgiften.
- En kund utan projektgrupp syns bara för administratörer.
- Måndagsinlägget, notiserna och kalenderjobbet går som förut till kundens Teams-kanal, oavsett projektgrupp.

**Vad det skyddar.** Projektgrupperna styr vad Klientdesk visar och hämtar. Själva SharePoint-listorna och kundmapparna styrs av SharePoint: den som har åtkomst till webbplatsen kan fortfarande öppna dem direkt i SharePoint eller Teams. Ska en kund vara helt stängd för andra behöver dess filer och listor egna behörigheter i SharePoint.

**Valfritt: stäng inloggningen i Entra.** Vill du att bara utvalda personer ens ska kunna logga in: Microsoft Entra → *Enterprise applications* → **Klientdesk** → *Properties* → **Assignment required?** = *Yes*, och lägg sedan till personerna eller en grupp under *Users and groups*. Andra i organisationen stoppas då redan vid inloggningen.

**Samtidiga ändringar.** Klientdesk läser om inställningarna precis innan den sparar och lägger bara på det du själv ändrat, så att en projektledare och en administratör inte skriver över varandra.

## Lennox internt

Sidan **Lennox internt** (i menyn under Mina uppgifter) är byråns egen arbetsyta, för det som inte hör till en kund.

- **Uppgifter**: en egen uppgiftslista med samma funktioner som kundernas, med ansvariga, datum och aktiviteter. Alla användare ser den och kan lägga till uppgifter. Interna uppgifter som är dina står också under **Mina uppgifter**.
- **Interna möten** är möten där bara Lennox är med (alla deltagare har en adress på någon av användarnas domäner) och som inte hör till en kund, till exempel via kundens nyckelord. De är **privata**: var och en ser bara sina egna, från sin egen kalender, och de hamnar aldrig i någon veckouppdatering.
- **Delade möten**: klickar någon av deltagarna på **Dela** vid mötet under *Mina interna möten* syns det för alla under Lennox internt, direkt. Är mötet återkommande delas alla tillfällen. **Delat** igen slutar dela. Det går också att sätta Outlook-kategorin *Lennox internt* på mötet; kategorin är personlig i Outlook, så det räcker att en person sätter den. Möten som är markerade som privata delas aldrig. Jobbet `internt.yml` läser användarnas kalendrar varannan timme på vardagar och sparar de delade mötena i `_klientdesk/internt.json`. Det använder samma kalenderåtkomst som måndagsjobbet, så den som ska få sina delade möten med måste finnas i Klientdesk-gruppen (installationens steg 3).
- **Inställningar → Lennox internt** (administratörer):
  - **Outlook-kategori** för delade möten (valfritt, knappen Dela räcker). Standard är *Lennox internt*; välj samma namn hos alla.
  - **Intern veckouppdatering** (av från början): måndagsjobbet postar veckans interna uppgifter och de delade mötena i en intern Teams-kanal. Skapa kanalens Workflows-webhook på samma sätt som för en kund (steg 6) och klistra in den.
  - **Intern tid från Fortnox** (av från början): visar timmar per person på byråns interna kund i Fortnox, utan budget. Ange det interna kundnumret, eller lämna rutan tom för de kunder Fortnox markerar som interna.

Lennox internt har ingen kundmapp, budget, publicitet, kalender eller månadsrapport.

## Månadsrapporter

Under **Månadsrapporter** i menyn ser du kunderna för en månad, och varje kund har fliken **Månadsrapport**. Förra månaden visas först. Dina egna kunder (där du är projektledare eller med i projektgruppen) står överst. Administratörer har de övriga under **Övriga kunder**, som är hopfälld tills man öppnar den, och **Skapa alla** gäller de kunder som syns.

1. **Skapa rapport** (eller **Skapa alla** för månaden). Rapporten fylls i med:
   - **Sammanfattning**: en mening om månaden. Skriv gärna till några rader själv.
   - **Tid**: rapporterade timmar från Fortnox och hur det står mot kundens avtal. I interna rapporter även tid per person.
   - **Genomförda uppgifter**: uppgifter som markerades som klara under månaden.
   - **Möten**: kundens möten i kalendern under månaden.
   - **Publicitet**: antal artiklar, räckvidd och annonsvärde, per kampanj och per artikel med medium och journalist.
   - **Nästa steg**: öppna uppgifter och möten som är inplanerade de närmaste 30 dagarna.
   - För kunder med områden och timpris finns också **Genomfört per område**, **Tidsuppdelning** och **Upparbetad fakturering** (se nedan).
2. **Redigera** genom att klicka i texten. Rubriker, tabeller och listor går att ändra, och verktygsraden har fet, kursiv, mellanrubrik och listor. Avsnitt kan döljas, och du kan lägga till egna avsnitt. Allt sparas automatiskt i SharePoint, så kollegor ser samma rapport.
3. **Uppdatera siffror** hämtar om allt till de avsnitt du inte har ändrat. **Hämta om** på ett avsnitt bygger om just det avsnittet.
4. **Word** laddar ner en .docx och **PDF** öppnar utskrift där du väljer *Spara som PDF*. Med en egen Word-mall fylls mallen i, och PDF:en görs av SharePoint.
5. **Markera som klar** låser rapporten och sparar den som Word i kundens mapp (`Rapporter/ÅÅÅÅ-MM Månadsrapport - Kund.docx`). **Ändra igen** låser upp den.

**Internt bruk eller till kunden.** Under Inställningar → Kunder → **Månadsrapport** väljer du vem rapporten är för. *Till kunden* (standard) tar inte med tid per person och markerar inte försenade uppgifter. *Internt bruk* tar med båda och märks *Intern månadsrapport*, också i sidfoten i Word. Valet gäller nya rapporter.

**Rapporter som kundens egen.** Under Inställningar → Kunder kan rapporten byggas som de rapporter ni redan skickar, till exempel LF Forskningsstiftelses:
- **Timpris** (fliken Tid): kronor per timme exklusive moms. Används för tid och fakturering i kronor.
- **Årspott** på en retainer (fliken Tid): en pott i kronor för timmar utöver retainern, per kalenderår, med eget namn, till exempel *Pott för arbetsanhopningar*. Extra timmar räknas mot potten från januari.
- **Områden** (fliken Månadsrapport): till exempel *Proaktiv kommunikation*, *Evenemang* och *Strategisk utveckling*, med kundens aktiviteter under. Avsnittet *Genomfört per område* listar månadens klara uppgifter under sitt område med aktiviteten som underrubrik. Uppgifter vars aktivitet inte hör till något område hamnar under *Övrigt*.
- **Avsnitt i rapporten**: vilka avsnitt som kommer med, i vilken ordning och med vilka rubriker, till exempel *Tid* som *Tidrapport*.
- **Tidsuppdelning** visar kronor per projekt i Fortnox (timmar gånger timpris), och tid som inte hör till ett projekt som *Övrigt*. I interna rapporter står timmarna med.
- **Upparbetad fakturering** visar retainerns timmar och kronor för månaden, extra timmar, hur mycket av årspotten som har använts och en prognos för året (avrundad till 5 000 kronor). Prognosen räknar på takten hittills i år.
- **Följ med nästa månad**: ett avsnitt du har lagt till själv, till exempel *Projektledning och allmänt*, kan markeras så att det kopieras till nästa månads rapport, på samma ställe.

**Egna Word-mallar.** Klientdesk har en egen layout, men ni kan ladda upp en Word-mall som fylls i automatiskt:
- **Lennox Word-mall** laddas upp under Inställningar → Dagordningar och rapporter. Den gäller **alla Word-filer** om inget annat är valt: månadsrapporter för kunder som inte har en egen mall, och dagordningar, både de du skapar i Klientdesk och de som måndagsjobbet skapar. Dagordningen får etiketten *Dagordning*, mötets ämne som rubrik och tiden som underrubrik, med mallens rubriker, numrerade lista och tabellstil. Utan mall, eller om mallen inte går att läsa, används Klientdesks egen layout. Ladda upp Lennox Word-mall (`.dotx`) som den är. Har mallen inga fält bygger Klientdesk rapporten av den: etikett, kundens namn som rubrik, månaden som underrubrik och sedan rapportens avsnitt med mallens rubriker, punktlistor, tabellstil och länkar. Datumväljaren i sidhuvudet får dagens datum.
- **Egen mall för kunden** väljs under kundens Månadsrapport.
- Börja med **Ladda ner exempelmall**: en Word-fil med alla delar på plats. Ändra typsnitt, färger, logotyp och ordning i Word och ladda upp den. **Testa mallen med den här månaden** fyller i den direkt.
- Fälten skrivs inom klammerparenteser, till exempel `{kund}`, `{månad}`, `{sammanfattning}` och `{nästa_steg}`. Listor upprepas per rad med `{#uppgifter}`…`{/uppgifter}`, gärna i en tabellrad. `{#intern}`…`{/intern}` kommer bara med i interna rapporter och `{^intern}`…`{/intern}` bara i rapporter till kund. Alla fält står under *Fält du kan använda i en egen mall* i inställningarna.
- Texten i avsnitten kommer från rapporten i Klientdesk, så det du skriver där hamnar i mallen. Mallen får ren text; formatering som fetstil kommer från mallen.
- Vill du ha avsnitt stycke för stycke, med listpunkter och fetstil i början av ett stycke (som *Retainerarbete:*), använd `{#stycken}`: `{fet}` är fetstil i början av stycket och `{text}` resten, och `{#punkt}`…`{/punkt}` gäller listpunkter. Det finns för egna avsnitt (`{#egna_avsnitt}`), alla avsnitt (`{#avsnitt}`) och som `{#tidrapport_stycken}` och `{#fakturering_stycken}`.
- `{@innehåll}` inne i `{#avsnitt}` eller `{#egna_avsnitt}` ger avsnittet som det står i rapporten, med mallens stilar för rubriker (*Rubrik 2* och *3*), listor (*Punktlista*, *Numrerad lista*), tabeller (mallens egen tabellstil) och länkar. Fältet ska stå ensamt i ett stycke.
- `{#områden}{namn}{#aktiviteter}{namn} {text}{/aktiviteter}{/områden}` ger *Genomfört per område* som det står i rapporten efter dina ändringar: en rubrik är ett område och fetstil först i ett stycke är en aktivitet. `{#tidsuppdelning}{namn}: {kronor} exklusive moms{/tidsuppdelning}` ger tidsuppdelningen.
- Mallarna sparas i `_klientdesk/mallar`. Har mallen fel, till exempel en klammerparentes som inte stängs, säger Klientdesk till när den laddas upp.

Bra att veta:
- Om två personer ändrar samma rapport samtidigt säger Klientdesk till, och du väljer om du vill se den andras version eller spara din.
- Tiden för äldre månader finns från och med att Fortnox-jobbet har körts en gång efter den här uppdateringen. Det hämtar då de senaste 12 månaderna.
- Mappen för Word-filerna ändrar du under Inställningar → Dagordningar, uppdateringar och rapporter.

## Kalender

Varje kund har fliken **Kalender** med en månadsvy och en lista. Färgerna visar vad det är:

| Typ | Färg | Varifrån |
|---|---|---|
| Möte | Blå | Din kalender i Microsoft 365, automatiskt |
| Uppgift | Grå | Uppgifter med datum, automatiskt |
| Aktivitet | Lila | Pressutskick, utspel, event – ur årsplaner och workshops eller tillagt för hand |
| Kampanj | Rosa | Kampanjperioder |
| Planering | Grön | Workshops, årsplanering, strategimöten |
| Kundens händelse | Olivgrön | Kundens egna rapportsläpp, stämmor, lanseringar |
| Extern | Orange | Rapporter, beslut, temadagar och event att känna till eller nyhetshaka på |

Klicka på typerna överst för att visa eller dölja dem. En händelse kan kopplas till en uppgift, och **Skapa uppgift** gör en uppgift av den (”Nyhetshaka: …” tre dagar före). Det som Claude eller ett flöde har lagt in märks med **Ny** tills någon har öppnat det. Tar du bort en sådan händelse kommer den inte tillbaka.

Händelserna kommer in på fyra sätt:

**1. Från kundens Claude-projekt (när du vill).** Klicka på **Från Claude-projekt** i kalendern och **Kopiera prompten**. Klistra in den i en ny chatt i kundens projekt i Claude. Claude använder allt underlag i projektet och söker på webben. Klistra in svaret i Klientdesk, bocka för det du vill ha och klicka **Lägg till markerade**. Det som redan finns i kalendern är redan avbockat. Claude-projekt går inte att koppla direkt till andra verktyg, därför går det via kopiera och klistra in.

**2. Claude varje måndag (automatiskt).** Ett GitHub-jobb startar Claude för varje kund. Claude
- läser nya eller ändrade dokument i **hela kundmappen** och håller **underlaget om kunden** aktuellt (se *Underlaget uppdateras av sig självt* nedan),
- läser nya eller ändrade filer i kundens planeringsmapp (standard `Planering`, med undermappar) – Word, PowerPoint, Excel, PDF och textfiler – och lägger in de planerade aktiviteterna, och
- letar externa händelser på webben utifrån **underlaget om kunden** (Inställningar → Kunder). Claude tittar bland annat i SCB:s publiceringskalender, riksdagens och regeringens kalendrar, hos myndigheter och branschorganisationer och i listor över temadagar.

  Så här kommer du igång:
  1. **Underlaget.** Det skrivs av sig självt första måndagen utifrån dokumenten i kundmappen. Vill du ha det direkt: klicka **Kopiera prompt för underlaget**, kör den i kundens Claude-projekt och klistra in svaret i fältet. Knappen finns för administratörer under Inställningar → Kunder → Kalender, och för kundens projektledare under Inställningar → Mina projekt och överst i kundens kalender (**Underlag för omvärldsbevakningen**). Projektgruppens övriga medlemmar ser underlaget men kan inte ändra det. Utan underlag letar Claude inte externa händelser för kunden (planeringsfilerna läses ändå).
  2. **Inloggning för Claude**, en av två GitHub-secrets (Settings → Secrets and variables → Actions):
     - `CLAUDE_CODE_OAUTH_TOKEN` – kör på ditt Claude-abonnemang (Pro, Max, Team eller Enterprise), utan separat API-fakturering. Installera Claude Code på din dator, kör `claude setup-token` och klistra in tokenen. Körningarna räknas mot ditt abonnemangs användning och är kopplade till ditt konto.
     - `ANTHROPIC_API_KEY` – en API-nyckel från Claude Console. Betalas per användning och är inte kopplad till en person. Webbsökning måste vara påslagen för organisationen i Console.
  3. Valfritt: en variabel `CLAUDE_MODEL` (Settings → Secrets and variables → Actions → Variables) om du vill välja modell, t.ex. `claude-sonnet-5-5`.
  4. Testa: Actions → **Kalender** → Run workflow, bocka i **Kör Claude-delen nu** och skriv gärna en kund.

  **Underlaget uppdateras av sig självt.** Varje måndag, före omvärldsbevakningen, letar jobbet efter dokument i kundmappen (Word, PowerPoint, Excel, PDF och text, fyra nivåer ner) som är nya eller har ändrats sedan förra veckan, högst tolv åt gången. Claude läser dem tillsammans med det nuvarande underlaget och skriver ett uppdaterat underlag efter samma mall som prompten. Under Inställningar → Kunder → Kalender väljer du per kund vad som ska hända:
  - **Claude uppdaterar underlaget automatiskt** (standard). Det nya underlaget används direkt i omvärldsbevakningen. Klientdesk visar vad som ändrades och vilka dokument som lästes, och **Ångra** tar tillbaka det som fanns innan. Skriver du själv i fältet gäller din text, och nästa uppdatering bygger på den.
  - **Claude föreslår ändringar som jag godkänner.** Förslaget visas med det som ändras markerat och knapparna **Använd** och **Avvisa**, och kunden får en markering i kundlistan.
  - **Inget.**

  **Claude lär sig vad som är relevant.** Öppna en extern händelse som Claude eller ett kalenderflöde har lagt in och klicka **Inte relevant**. Händelsen tas bort, och varje måndag får Claude en lista med det ni har markerat så att liknande förslag blir färre. Claude får också veta vilka externa händelser ni har valt att arbeta med, alltså gjort en uppgift av eller lagt in själva, och letar efter fler av samma slag. Markeringarna syns, och kan tas bort, under Inställningar → Kunder → Kalender. **Ta bort** tar bara bort händelsen, till exempel om datumet är fel eller den finns två gånger.

  Mappar som dagordningarna och månadsrapporterna hamnar i läses aldrig, inte heller mappar vars namn börjar med `_`. Fler mappar kan väljas bort per kund, till exempel Ekonomi eller Avtal. Uppdateringen görs i en körning som bara kan läsa filerna och inte når webben. Texten i dokumenten behandlas som underlag och inte som instruktioner, och länkar och e-postadresser tas bort ur underlaget innan det används. Versionerna sparas i `_klientdesk/underlag.json`.

**3. Kalenderflöden (varje morgon, automatiskt).** Under Inställningar → Kunder kan du lägga in kalendrar i iCal- eller RSS-format med nyckelord, t.ex. riksdagens kalender för ett utskott. Händelser de närmaste sex månaderna som innehåller något av nyckelorden läggs in som externa händelser, och flyttas om datumet ändras.
   - **Riksdagen:** gå till data.riksdagen.se/kalender, välj utskott (t.ex. Näringsutskottet) och formatet Icalendar, klicka Visa och kopiera adressen.
   - SCB:s publiceringskalender finns inte som flöde, men Claude tittar i den varje måndag.

**4. För hand.** **Ny händelse**, eller klicka på en dag i månadsvyn.

## Aktiviteter

En uppgift kan höra till en aktivitet, t.ex. *Almedalen*, *Vårkampanjen* eller *Lansering av rapporten*. Det är valfritt: uppgifter utan aktivitet fungerar som förut.

- **Sätta aktivitet**: skriv `#Almedalen` i snabbfältet, t.ex. `Medielista för Almedalen #Almedalen @Johan fre`. Har aktiviteten mellanslag räcker början av namnet om den redan finns (`#vindparken` blir *Vindparken Storberget*), annars skriv `#Ny_aktivitet` med understreck. Aktiviteten går också att sätta eller ändra i fältet **Aktivitet** när du öppnar en uppgift. Där föreslås kundens befintliga aktiviteter, kalenderns aktiviteter och kampanjer och kampanjerna i Publicitet. Stor eller liten bokstav spelar ingen roll, så *almedalen* hamnar under *Almedalen*.
- **Se allt för en aktivitet**: på kundens flik **Uppgifter**, välj aktiviteten i listan bredvid Status/Aktivitet. Du ser då hur många uppgifter som är öppna och klara och kan hoppa till aktiviteten i kalendern. Nya uppgifter du skriver i snabbfältet hamnar i den valda aktiviteten. Välj **Utan aktivitet** för att se det som inte är märkt.
- **Gruppera**: knappen **Aktivitet** grupperar alla uppgifter per aktivitet, med den som har närmast datum först. Klicka på en rubrik för att se bara den aktiviteten.
- **I kalendern**: öppnar du en aktivitet eller kampanj i kalendern visas uppgifterna med samma namn. **Skapa uppgift** från en av kundens egna händelser i kalendern märker uppgiften med händelsens namn.
- **I Teams**: aktiviteten är en kolumn i kundens uppgiftslista och kan ändras direkt i fliken. Syns den inte i fliken, välj **Visa/dölj kolumner** i listan och kryssa i *Aktivitet*.
- **I måndagens uppdatering och månadsrapporten**: se *Varje vecka* nedan. I månadsrapporten får tabellen över klara uppgifter en kolumn för aktivitet.

Kolumnen läggs till automatiskt i befintliga listor första gången någon som får ändra listan, t.ex. en ägare av kundwebbplatsen, öppnar kunden i Klientdesk. Tills dess står kundens uppgifter i måndagens inlägg i en enda lista.

## Varje vecka

- **Måndag 08:00** skapas dagordningarna och uppdateringarna postas. GitHub startar schemalagda jobb ibland några minuter sent. Jobbet körs en gång i timmen på måndagsmorgonen, väntar in rätt klockslag och gör jobbet bara en gång. Det blir därför rätt både på sommar- och vintertid.
- Om en körning misslyckas mejlar GitHub dig, och Klientdesk visar det under Måndagsuppdatering.
- Mötena kommer från kalendrarna för alla i kundens projektgrupp, projektledaren och medlemmarna, plus en eventuell extra kalender. Samma möte i flera kalendrar räknas en gång, och möten markerade som privata används inte. Förhandsvisningen i appen bygger på din egen kalender, så det postade inlägget kan ha fler möten.
- Inlägget innehåller veckans möten, öppna uppgifter sorterade per aktivitet, **På gång externt** (externa händelser i kundens kalender de närmaste två veckorna, med vinkel och källa), tiden i Fortnox och det som blev klart. Har en kund bara externa händelser på gång postas inlägget ändå.
- Uppgifterna i inlägget står under en rubrik per aktivitet, med ansvarig och datum på varje rad. Det som inte hör till någon aktivitet står sist under **Övriga uppgifter**. Har ingen av kundens öppna uppgifter en aktivitet blir det en enda lista. Exempel:

  > **Aktivitet: Almedalen**
  > • Skriv pressmeddelande – Elin Berg, senast fre 26 jun
  > • Medielista för Almedalen – Johan Lind, senast mån 29 jun
  > **Övriga uppgifter**
  > • Fakturaunderlag – Gabe Karp, senast tis 30 jun
- Under **Måndagsuppdatering** i appen ser du hur varje inlägg kommer att se ut, och efteråt när det postades. Ändra uppgifterna eller kalendern om något ska se annorlunda ut, eftersom inlägget byggs från dem.

## I Teams

- **Status och aktivitet**: ändra direkt i kundens uppgiftsflik. Klientdesk läser samma lista, så ändringen syns direkt (tryck på ↻ eller ladda om).
- **Kommentarer**: svara på veckouppdateringen i kanalen. Svaren visas under **Från Teams** på kundsidan och räknas på översikten. Med **Gör till uppgift** blir en kommentar en uppgift.
- Knapparna i inlägget leder till uppgiftslistan, kundsidan i Klientdesk och kundmappen.

## Snabbkommandon

- **Ny uppgift**: skriv på raden ”Lägg till en uppgift…” och tryck Enter. `@namn` sätter ansvarig, flera `@` ger flera ansvariga (`@Elin @Johan`) och `@ingen` ger ingen ansvarig. Utan `@` blir du ansvarig. Ett datumord sist sätter datum: `idag`, `imorgon`, en veckodag (`fre`), `nästa vecka`, `21/1` eller `2027-01-21`. `#aktivitet` sätter aktivitet (se Aktiviteter). Exempel: `Skicka medielista till Maria #Almedalen @Elin fre`.
- **Ansvariga**: en uppgift kan ha en, flera eller ingen ansvarig. Öppna uppgiften och klicka på namnen för att välja. Uppgifter du delar med andra syns under **Mina uppgifter**, och måndagens inlägg skriver t.ex. *Elin Berg och Johan Lind* eller *ingen ansvarig*. I SharePoint-listan och Teams-fliken står flera namn med komma i kolumnen Ansvarig, t.ex. `Elin Berg, Johan Lind`.
- Klicka på ringen för att byta status (Att göra → Pågår → Klar). Klicka på raden för att öppna uppgiften.
- **⌘K / Ctrl+K** hoppar vart som helst. **C** skapar en uppgift.

## Bra att veta

- Kanalerna måste ligga i samma Microsoft 365-organisation som du loggar in i.
- Inställda, avböjda och heldagshändelser tas inte med. Det gör inte heller möten utan andra deltagare.
- Befintliga dagordningar skrivs aldrig över. Laddar ni upp en ny Lennox Word-mall gäller den för nya dagordningar.
- *Åtgärder* heter numera *uppgifter*. Nya listor heter ”Uppgifter – Kundnamn”. Listor som redan fanns heter fortfarande ”Åtgärder – Kundnamn” i SharePoint och fungerar som förut, eftersom Klientdesk hittar listan på dess id och inte på namnet. Vill du byta namn på en sådan lista gör du det i SharePoint (listans inställningar → Listnamn, beskrivning och navigering), och fliken i Teams döper du om med **Byt namn**.
- Sparade månadsrapporter behåller rubriken *Genomförda åtgärder* tills du klickar på **Hämta om** eller **Uppdatera siffror**, eller skriver om rubriken själv.
- Jobben loggar in mot Microsoft utan lagrad hemlighet. Den federerade uppgiften i Entra är knuten till repots namn och grenen `main`, så om repot byter namn eller ägare måste uppgiften ändras.
- Jobbets logg innehåller bara antal, aldrig kundnamn eller mötesrubriker.
- Jobben postar bara till Microsofts adresser för Teams-arbetsflöden (som slutar på `logic.azure.com`, `api.powerplatform.com` eller `webhook.office.com`), även om någon ändrar en webhook i `config.json`.
- Claude läser planeringsfilerna och söker på webben i två separata körningar. Körningen som läser filerna har inga webbverktyg, och webbsökningen ser varken filerna eller kundens interna planer. Claude Code har en fast version i `kalender.yml` (`CLAUDE_CODE_VERSION`); höj den medvetet.
- Inloggningen sparas bara i webbläsarfliken och försvinner när den stängs. En ny flik loggar in igen automatiskt via Microsoft, utan lösenord.
- Den publicerade sidan har en säkerhetspolicy (`automation/csp.mjs`, läggs in vid publiceringen) som bara låter den köra sina egna skript och bara prata med Microsoft. Ändrar du skripten i sidan räknas policyn om automatiskt.

## Felsökning

| Problem | Lösning |
|---|---|
| *AADSTS50011 … redirect URI* vid inloggning | Adressen i webbläsaren måste vara exakt `https://lennox-pr.github.io/lennox-client-desk/`, med snedstreck sist. |
| *Kräver administratörsgodkännande* | En administratör behöver bevilja medgivande i appregistreringen. |
| Inga kunder | Kontrollera `siteUrl`, `library` och `clientsFolder` i `config.js`, eller töm dem och använd Kom igång-sidan igen. |
| Måndagsjobbet: *N gick inte att läsa* | Några i projektgrupperna är inte med i gruppen som jobbet har kalenderåtkomst till. Be IT lägga till dem (steg 3.5). |
| Måndagsjobbet: *kunder utan projektgrupp* | De kunderna får inga möten. Välj projektgrupp under Inställningar → Kunder, eller en extra kalender. |
| ”Kunde inte läsa kanalen” | Du måste vara medlem i kanalen, och `ChannelMessage.Read.All` måste vara godkänd. |
| Jobbet: *Inloggningen mot Microsoft misslyckades … AADSTS700213* (eller *AADSTS70021*) | Den federerade uppgiften i Entra matchar inte. Loggen visar exakt vilken identifierare (subject) GitHub skickar; kopiera den till uppgiften under jobbappens *Federerade autentiseringsuppgifter*. |
| Jobbet: *Inloggningen mot Microsoft misslyckades* (annat fel) | Kontrollera `AZURE_TENANT_ID` och `AZURE_CLIENT_ID`. Används fortfarande en klienthemlighet: kontrollera att den inte har gått ut. |
| Jobbet: *Access denied* mot SharePoint | Steg 3.4, behörigheten `write` på kundwebbplatsen, saknas. |
| Fortnox-tid: *Fortnox godtog inte koden* | Koden gäller i 10 minuter och bara en gång. Anslut igen från Inställningar → Fortnox. |
| Fortnox-tid: *Inloggningen mot Fortnox misslyckades* | Kontrollera `FORTNOX_CLIENT_ID` och `FORTNOX_CLIENT_SECRET`, och att anslutningen inte har tagits bort i Fortnox. |
| En kund visar ”Inte kopplad” under tid | Ange kundens Fortnox-kundnummer under Inställningar → Kunder. Inställningar → Fortnox listar tid på okopplade kunder. |
| Publicitet: *ett flöde kunde inte läsas (flödet svarade 401/403)* | Adressen kräver inloggning eller har slutat gälla. Be Retriever om en ny RSS-adress. Status per flöde syns under Inställningar → Kunder. |
| Månadsrapport: tiden saknas för en äldre månad | Kör ”Fortnox-tid” en gång i GitHub Actions (Actions → Fortnox-tid → Run workflow), och klicka sedan på *Hämta om* på avsnittet Tid. |
| Månadsrapport: *Någon annan har ändrat rapporten samtidigt* | Välj *Visa deras version* för att se kollegans ändringar, eller *Spara min version* för att skriva över. |
| Kalender: *Ingen inloggning för Claude* i jobbets logg | Lägg in `CLAUDE_CODE_OAUTH_TOKEN` eller `ANTHROPIC_API_KEY` som GitHub-secret (se Kalender). |
| Kalender: *Claude-delen misslyckades* | Om tokenen har gått ut: kör `claude setup-token` igen och byt secret. Med API-nyckel: kontrollera saldot och att webbsökning är påslagen i Console. Kör sedan Kalender för hand med **Kör Claude-delen nu**. |
| Kalender: *ett kalenderflöde kunde inte läsas* | Kontrollera adressen. Status per flöde syns under Inställningar → Kunder. |
| Uppgifter: fältet Aktivitet säger *Kolumnen saknas* | Listan saknar kolumnen och du fick inte lägga till den. Be någon med ägarbehörighet på kundwebbplatsen öppna kunden i Klientdesk en gång, eller lägg till en textkolumn med namnet `Activity` i listan. Ladda sedan om. |
| Jobbet: *webhooken svarade 4xx* | Flödet i kanalen är avstängt eller borttaget. Skapa ett nytt och klistra in den nya adressen. |
| Lennox internt: ett delat möte syns inte | Delat med knappen syns direkt för alla. Delat via Outlook: kontrollera att kategorin heter exakt som under Inställningar › Lennox internt, att mötet inte är privat och att alla deltagare är från Lennox. Delade möten från andras kalendrar uppdateras varannan timme på vardagar (Actions → Interna möten → Run workflow uppdaterar direkt). Den som satt kategorin måste vara användare i Klientdesk och finnas i Klientdesk-gruppen. |
| Jobbet: *webhooken är inte en adress för Teams-arbetsflöden* | Adressen i Inställningar → Kunder är inte en webhook från Teams. Kopiera den igen från arbetsflödet i kanalen. |

## Filer

| Fil | Innehåll |
|---|---|
| `index.html` | Webbappen |
| `core.js` | Delad logik: datum, mötesmatchning, dagordningen, veckouppdateringen, medietrackern, månadsrapporten och kalendern |
| `config.js` | Inställningar för installationen |
| `vendor/` | Microsofts inloggningsbibliotek (MSAL 4.30.0) och docx 9.5.1 för Word |
| `fortnox.html` | Sidan Fortnox skickar tillbaka till när anslutningen godkänts |
| `automation/monday.mjs` | Måndagsjobbet |
| `automation/fortnox.mjs` | Hämtar tid från Fortnox |
| `automation/internt.mjs` | Sparar delade interna möten till Lennox internt |
| `automation/nyhetshak.mjs` | Nyhetshak två gånger om dagen, från Retriever och webben |
| `vendor/kd-template.js` | Fyller i egna Word-mallar (docxtemplater och PizZip, MIT-licens), byggd med esbuild |
| `automation/csp.mjs` | Lägger in sidans säkerhetspolicy vid publiceringen |
| `automation/media.mjs` | Hämtar publicitet från Retriever och skickar notiser |
| `automation/kalender.mjs` | Läser kalenderflöden och startar Claude för kundkalendrarna |
| `automation/anteckningar.mjs` | Mötesanteckningar och förslag på åtgärder från Teams-transkriptioner |
| `automation/lib.mjs` | Delad kod för jobben |
| `.github/workflows/monday.yml` | Schemat för måndagsjobbet |
| `.github/workflows/fortnox.yml` | Schemat för Fortnox-tid |
| `.github/workflows/internt.yml` | Schemat för delade interna möten |
| `.github/workflows/nyhetshak.yml` | Schemat för nyhetshak (vardagar kl. 7 och 12) |
| `.github/workflows/media.yml` | Schemat för publicitet från Retriever |
| `.github/workflows/kalender.yml` | Schemat för kundkalendrarna (varje morgon, Claude på måndagar) |
| `.github/workflows/anteckningar.yml` | Schemat för mötesanteckningar (varje timme på vardagar) |
| `.github/workflows/pages.yml` | Publicering till GitHub Pages |
