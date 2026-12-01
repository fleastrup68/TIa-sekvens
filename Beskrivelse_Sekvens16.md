# Funktionsbeskrivelse – Sekvensskabelon 16 step

**Platform:** Siemens TIA Portal V21, S7-1500 / S7-1200, WinCC Unified PC
**Sprog:** SCL
**Version:** 2.2 – 2026-11-26

---

## 1. Formål

Skabelonen er en standard til at lave styringssekvenser (trinstyringer) med op til 16 step.
Sekvensens logik (stepskift, timer, log, alarm og HMI) ligger i én fast blok, som genbruges uændret.
Selve procesdelen, dvs. hvad der skal ske i hvert step og hvornår der skal skiftes, skrives i en
kopi af skabelonblokken. Alle sekvenser i et anlæg kommer derfor til at opføre sig ens og er lette
at fejlfinde.

## 2. Opbygning

```
OB1 (Main)
 └─ "MinSekvens_DB"  →  FB_MinSekvens            (skabelon – én kopi pr. sekvens)
                         ├─ Step-regioner         (tekst, timeout, skiftebetingelse pr. step)
                         ├─ Seq : FB_Sekvens16    (sekvensmotor – multi-instans)
                         │    ├─ Program_Alarm    (timeout-alarm til WinCC)
                         │    └─ FC_SekvensLogTekst (loglinjer som tekst)
                         └─ Udgange               (step bits → ventiler/motorer)

 io_Data ◄──► "Sekvens_Data".MinSekvens       (RETAIN: step, steptimer, tællere)
 io_Log  ◄──► "Sekvens_Data".MinSekvens_Log   (log over 50 stepskift - retain valgfrit)
 io_HMI  ◄──► "Sekvens_HMI".MinSekvens        (HMI: kommandoer og status)
```

| Blok | Type | Beskrivelse |
|---|---|---|
| `typ_SekvensLog` | PLC-datatype | Én linje i step-loggen |
| `typ_SekvensData` | PLC-datatype | Step-nr, steptimer og tællere |
| `typ_SekvensHMI` | PLC-datatype | HMI-interface: kommandoer, status, oversigt og log |
| `FC_SekvensTal` | FC | Hjælpefunktion: tal til tekst med foranstillede nuller |
| `FC_SekvensLogTekst` | FC | Hjælpefunktion: én log-post som tekstlinje |
| `FB_Sekvens16` | FB | Sekvensmotoren. Rettes ikke. |
| `FB_MinSekvens` | FB | Skabelon. Kopiér og ret for hver sekvens. |
| `Sekvens_Data` | Global DB | Step (retain) og log (retain valgfrit) for alle sekvenser |
| `Sekvens_HMI` | Global DB | HMI-interface for alle sekvenser |
| `MinSekvens_DB` | Instans-DB | Instans af skabelonen |

**Hvorfor InOut?** Step-nr, steptimer og log ligger i den globale DB `Sekvens_Data` og ikke i
instans-DB'en. Når der tilføjes ind- eller udgange i skabelonen og instans-DB'en derfor
reinitialiseres ved download, bevares sekvensens step og log.

## 3. Sekvensens forløb

```
          Start (flanke) + Trans[0]
 [Step 0] ─────────────────────────► [Step 1] ──Trans[1]──► [Step 2] ──Trans[2]──► ... [Step n]
  Hvile                                                                                 │
    ▲                                                                       Trans[n] + Naeste=99
    │                                                                       eller step 16 færdig
    └──────────────── Sekvens slut (o_Done) ◄──────────────────────────────────────────┘
                      (ved AutoRestart → direkte til step 1)
```

- **Step 0 – Hvile:** sekvensen er stoppet og alle step bits for step 1–16 er FALSE.
- **Start:** en positiv flanke på Start starter sekvensen i step 1, hvis startbetingelserne
  `Trans[0]` er opfyldt.
- **Stepskift:** når skiftebetingelsen `Trans[n]` for det aktive step er TRUE, skiftes til næste step.
  Kun det aktive steps betingelse bliver brugt.
- **Næste step:** normalt n+1. Det kan ændres pr. step med `#Naeste[n]`:

  | Værdi | Betydning |
  |---|---|
  | 0 (udeladt) | Næste step (n+1) – standard |
  | 1..16 | Spring til dette step (forgrening/løkke) |
  | 99 | Sekvens slut |

- **Slut:** efter step 16, eller når et step har `Naeste = 99`, er sekvensen gennemført.
  `o_Done` giver en puls, og cyklustælleren tælles op. Derefter går sekvensen til step 0, eller til
  step 1 hvis auto-genstart er valgt og startbetingelserne er opfyldt.
- **Ubrugte step:** står i skabelonen med tom tekst (`#Tekst[n] := ''`). De nås aldrig, skjules på
  HMI og kan ikke tvinges til fra HMI.

## 4. Sådan skrives et step

Hvert step har sin egen `REGION` i skabelonen. Overskriften skrives med eget navn, så blokken
foldet sammen læses som en liste over sekvensen.

```
REGION Step 02 - Start omrører
    #Tekst[2]  := 'Start omrører';                    // tekst til HMI / log / alarm
    #MaxTid[2] := T#10S;                              // timeout (udelad = ingen)
    #Trans[2]  := #i_M1_Koerer AND #StepTid >= T#2S;  // skiftebetingelse
END_REGION
```

| Navn | Betydning |
|---|---|
| `#Tekst[n]` | Beskrivelse af step n (maks 40 tegn). Tom = step ikke i brug |
| `#MaxTid[n]` | Max tid i step n før alarm. Udeladt = ingen overvågning |
| `#Naeste[n]` | Kun ved spring eller slut (99) |
| `#Trans[n]` | Betingelse for at forlade step n. `#Trans[0]` = startbetingelser |
| `#StepTid` | Tid i aktivt step (TIME) |
| `#S[n]` | Step bit: TRUE når step n er aktivt |
| `#JumpTo` | Spring direkte til et step fra programmet (fx ved fejl) |
| `#AktStep` | Kun til visning: aktuelt step. Står øverst i hver step-region, så det ses online ved siden af betingelsen |

Konfigurationen nulstilles i starten af hver cyklus. Kun det, der står i step-regionerne, gælder.

## 5. Driftsformer

Alle funktioner kan styres både fra programmet (indgange) og fra HMI. De virker side om side (OR).

| Funktion | Indgang | HMI | Virkning |
|---|---|---|---|
| Start | `i_Start` (flanke) | `Cmd_Start` | Starter fra step 0. Fortsætter efter genstart-pause. |
| Pause | `i_Hold` | `Sel_Hold` | Ingen stepskift. Steptimeren står stille. Step bits forbliver aktive, men skabelonen slukker aktuatorerne (se afsnit 7). Ved Start/ophævet pause fortsætter sekvensen i samme step. |
| Reset | `i_Reset` | `Cmd_Reset` | Går altid til step 0 og kvitterer alarm. Højeste prioritet. |
| Step-for-step | `i_StepMode` + `i_StepConfirm` | `Sel_StepMode` + `Cmd_StepConfirm` | Skift kræver både opfyldt betingelse og bekræft. Til idriftsætning. |
| Spring | `i_JumpTo` (1..16) | – | Springer straks til step. Prioritet over transition. Ikke under pause. |
| Tvang | `i_ForceStep` + `i_Force` | `ForceStep` + `Cmd_Force` | Sætter sekvensen direkte i et step 0..16 – også fra step 0 og under pause. |
| Gentag | `i_AutoRestart` | `Sel_AutoRestart` | Sekvensen kører forfra uden stop i step 0. |
| Kvittér | `i_AlarmAck` | `Cmd_AlarmAck` | Kvitterer timeout-alarm |

**Prioritet:** Reset → Tvang → Pause → Start / Spring → Transition.

**Tvang fra HMI** er kun tilladt når sekvensen er i pause, step-mode, genstart-pause eller step 0
(`ForceTilladt`), og kun til et step der er i brug. Tvang fra programmet har ingen begrænsning.
Tvang ignorerer skiftebetingelser, og aktuatorerne for det nye step aktiveres med det samme,
medmindre pause er aktiv.

### 5.1 Step-for-step (step-mode)

Indkøringsfunktion. Slås til med `Sel_StepMode` på HMI eller `i_StepMode` fra programmet.

- **Normal drift:** når `#Trans[n]` er opfyldt, skifter sekvensen straks til næste step.
- **Step-mode:** når `#Trans[n]` er opfyldt, bliver sekvensen stående. Lampen **VENTER**
  (`WaitConfirm`) lyser, og knappen **NÆSTE STEP** bliver aktiv. Først ved tryk skiftes der.

Skiftebetingelsen skal stadig være opfyldt – NÆSTE STEP springer ikke en betingelse over, den
bekræfter blot skiftet. Er "Skift OK" grå, sker der intet ved tryk. På den måde kan man følge
sekvensen ét step ad gangen.

### 5.2 Spring (`#JumpTo`) – fra programmet

Spring bruges til **forgrening** i processen og skrives i egen kode i FB_MinSekvens
(regionen *Spring (valgfrit)*). Det findes ikke på HMI.

```
IF #S[3] AND #i_Fejl THEN
    #JumpTo := 5;      // fejl under opvarmning -> gå til tøm tank
END_IF;
```

- `#JumpTo` nulstilles automatisk i starten af hvert scan (regionen *Forberedelse*). Det virker
  derfor som en **betingelse**, ikke som en værdi der bliver stående.
- Står der et tal 1..16, som ikke er det aktuelle step, springer sekvensen **i samme scan** –
  uden flanke og uden tryk.
- Spring har prioritet over den normale skiftebetingelse.
- Spring virker **ikke** i step 0 (der skal Start til) og **ikke** under pause.
- Spring venter ikke på NÆSTE STEP i step-mode – det er en procesreaktion.
- Logges med årsag **"Spring"**.

### 5.3 Tvang (Force) – manuel indgriben

Tvang bruges når operatør eller service manuelt vil sætte sekvensen i et bestemt step, fx efter
en fejl eller ved indkøring.

- Skriv stepnummer i **Tving til** (`ForceStep`) og tryk **TVING** (`Cmd_Force`).
  Fra programmet: `i_ForceStep` + positiv flanke på `i_Force`.
- Udføres kun på **flanken** (trykket). At skrive tallet alene gør ingenting.
- Fra HMI kun når `ForceTilladt` (pause, step-mode, genstart-pause eller step 0) og kun til et
  step der er i brug (har tekst).
- Virker også i step 0 og under pause – modsat Spring.
- Logges med årsag **"Tvang"**.

### 5.4 Spring og Tvang – forskelle

Spring og Tvang er to uafhængige funktioner.

| | Spring (`JumpTo`) | Tvang (`Force`) |
|---|---|---|
| Hvem udløser | Programkoden | Operatør (HMI) eller program (`i_Force`) |
| Udløses af | Tallet står der (hvert scan) | Tryk / positiv flanke |
| Virker under pause | Nej | Ja |
| Virker fra step 0 | Nej | Ja (også til step 0) |
| Beskyttet på HMI | – | Kun når `ForceTilladt` |
| Formål | Forgrening i processen | Manuel indgriben |

## 6. Steptimer

- `#StepTid` / `o_StepTime` (TIME) og `o_StepTime_s` (REAL, sekunder) angiver tiden i det aktive step.
- Timeren nulstilles ved hvert stepskift og står stille under pause.
- Den måles med `RUNTIME`, så den er uafhængig af cyklustid og OB.
- Timeren går op til ca. 23 døgn og er RETAIN.
- Brug i en skiftebetingelse: `#Trans[4] := #StepTid >= T#10M;`

## 7. Step bits

- `#S[0..16]` (= `o_StepBit`): præcis én bit er TRUE, nemlig den for det aktive step.
- `#S` dannes to gange pr. scan:
  - i `REGION Forberedelse` ud fra det gemte step (`io_Data.Step`). Så er `#S[n]` gyldig i
    step-regionerne og kan bruges i skiftebetingelser og spring, fx `IF #S[3] AND #i_Fejl THEN`.
  - efter motorkaldet fra `#Seq.o_StepBit`. Så følger udgangene et stepskift i samme scan.
- `#Seq.o_StepEntry` er TRUE i én cyklus, når et nyt step aktiveres. Den bruges fx til at nulstille
  tællere eller sætte setpunkter.
- Princip: hver aktuator har **én** linje i `REGION Udgange`, hvor de step, den skal være aktiv i,
  er OR'et sammen:
  `#o_Ventil := #tempUdgangOK AND (#S[2] OR #S[4]);`
- Derved kan en aktuator ikke blive styret fra flere steder i programmet.

**Pause og udgange.** Sekvensmotoren stopper kun stepskift og steptimer. Det er skabelonen, der
bestemmer hvad aktuatorerne gør i pause, via to hjælpebits:

| Hjælpebit | FALSE når | Bruges til |
|---|---|---|
| `#tempUdgangOK` | Pause (`i_Hold`, `i_Fejl`, HMI-pause) eller genstart-pause | Standard – aktuatoren slukker i pause |
| `#tempUdgangOK_Pause` | Kun genstart-pause | Undtagelser der skal køre videre i pause (fx omrører, køling) |

Når pausen ophæves, tænder aktuatorerne igen for det step, sekvensen står i.

**Se om sekvensen er i pause:**

| Hvor | Signal |
|---|---|
| Skabelonens udgang | `"MinSekvens_DB".o_Hold` (og `o_RestartHold` for genstart-pause) |
| Inde i skabelonen | `#Seq.o_Hold` |
| HMI | `Sekvens_HMI.MinSekvens.Hold` / `.RestartHold` |

`o_Hold` er kun TRUE når sekvensen kører (step ≠ 0).

### 7.1 Brug af step i andre blokke

`#S` er en temp-variabel og findes kun inde i FB_MinSekvens. Uden for blokken bruges stepnummeret
i den globale DB:

| Hvor | Signal | Brug |
|---|---|---|
| Global DB | `"Sekvens_Data".MinSekvens.Step` | **Anbefales.** Det step motoren arbejder med. Retain, og overlever ændringer af interface og reinit af instans-DB. |
| Instans-DB | `"MinSekvens_DB".Seq.o_StepBit[n]`, `"MinSekvens_DB".o_Step` | Virker, men nulstilles ved reinit af instans-DB'en. |
| HMI-DB | `"Sekvens_HMI".MinSekvens.StepAktiv[n]` | Kun til HMI – byg ikke logik på den. |

Eksempel i en anden blok:

```
#Pumpe    := "Sekvens_Data".MinSekvens.Step = 3;
#Fyldning := "Sekvens_Data".MinSekvens.Step >= 1 AND "Sekvens_Data".MinSekvens.Step <= 2;
```

Vær opmærksom på:
- **Kaldrækkefølge:** kaldes den anden blok før FB_MinSekvens i OB1, ser den stepnummeret fra
  forrige scan (én cyklus forsinket). Kald gerne sekvensen først.
- **Pause:** stepnummeret står der også under pause. Skal en aktuator i en anden blok slukke i
  pause, skal `"MinSekvens_DB".o_Hold` og `o_RestartHold` også indgå.
- **Én linje pr. aktuator:** styr helst en aktuator ét sted. Udgange styret fra flere blokke er
  sværere at fejlsøge.

### 7.2 Samspil mellem sekvenser

Eksempel: sekvensen i `FB_Tank2` må først gå videre fra step 5, når MinSekvens står i step 3.
Betingelsen skrives direkte i step-regionen i `FB_Tank2`:

```
REGION Step 05 - Vent på MinSekvens step 3
    #AktStep := #io_Data.Step;   // KUN TIL VISNING
    #Tekst[5] := 'Vent på MinSekvens step 3';
    // Frigivelse fra anden sekvens
    #Trans[5] := "Sekvens_Data".MinSekvens.Step = 3;
END_REGION
```

- Sekvensen kan læses fra top til bund, og værdien ses online ved betingelsen.
- *Cross-reference* på `"Sekvens_Data".MinSekvens.Step` viser, hvor den bruges.
- `FB_Tank2` er nu bundet til MinSekvens. Kopieres blokken til en ny sekvens, skal referencen
  rettes. Omdøbes `MinSekvens` i `Sekvens_Data`, retter TIA normalt referencen selv – ellers giver
  oversættelsen en fejl.
- Alternativ for blokke der genbruges: lav en indgang (fx `i_MinSekvensStep3`) på `FB_Tank2` og
  forbind den i OB1: `i_MinSekvensStep3 := "Sekvens_Data".MinSekvens.Step = 3`.

**Kan MinSekvens nå at forlade step 3, før Tank2 når step 5?** `= 3` er kun TRUE, mens MinSekvens
står i step 3. Ellers venter Tank2 for evigt.

| Situation | Løsning |
|---|---|
| MinSekvens står længe i step 3 | `= 3` er nok |
| Tank2 må fortsætte, når MinSekvens er nået *mindst* til step 3 | `>= 3` (pas på spring tilbage og step 0 efter slut) |
| Begge skal synkroniseres | Handshake: MinSekvens venter i step 3, til Tank2 er gået videre |

Handshake – i FB_MinSekvens step 3:

```
#Trans[3] := #i_TempOK AND "Sekvens_Data".Tank2.Step > 5;
```

Kan Tank2 springe tilbage eller slutte, før MinSekvens når step 3, er `> 5` ikke nok. Så skal
Tank2 sætte en kvitteringsbit, som MinSekvens nulstiller.

## 8. Timeout-overvågning og alarm

- `#MaxTid[n]` angiver den maksimale tid i step n. Udeladt eller `T#0MS` betyder ingen overvågning.
- Ved overskridelse sættes `o_TimeoutAlarm`, og `o_TimeoutStep` viser hvilket step.
- Alarmen gives én gang pr. step og kvitteres med Kvittér eller Reset.
- Sekvensen stoppes **ikke** automatisk. Skal den stoppe ved timeout, sættes `o_TimeoutAlarm` på
  pause i den kaldende blok.

**Program_Alarm:** Sekvensmotoren indeholder en `Program_Alarm`, så timeout vises i WinCC Unified's
alarmliste og alarmhistorik uden opsætning af HMI-alarmer.

| Ledsageværdi | Indhold |
|---|---|
| `@1%s@` | Prefix fra indgangen `i_Prefix`, fx `SPVA12` |
| `@2%d@` | Step med timeout |
| `@3%s@` | Steptekst |

Alarmteksten sættes **én gang** i `FB_Sekvens16` (PLC supervisions & alarms):
`@1%s@ Timeout i step @2%d@: @3%s@`, hvilket giver fx **"SPVA12 Timeout i step 3: Opvarm"**.
Alle sekvenser arver teksten og adskilles af deres prefix.

Kræver S7-1500 eller S7-1200 med firmware V4.2 eller nyere.

## 9. Log over de sidste 50 stepskift

Loggen ligger i `Sekvens_Data.MinSekvens_Log[0..49]`. `[0]` er det nyeste skift, og det ældste
forsvinder, når der kommer et nyt.

| Felt | Type | Indhold |
|---|---|---|
| `Nr` | DInt | Løbenummer (stiger altid) |
| `FraStep` | Int | Step der blev forladt |
| `FraTekst` | String[40] | Tekst for det forladte step |
| `TilStep` | Int | Step der blev aktiveret |
| `Aarsag` | Int | 1 = Transition, 2 = Spring, 3 = Start, 4 = Reset, 5 = Sekvens slut, 6 = Tvang |
| `TidIStep` | Time | Hvor længe `FraStep` var aktivt |
| `Tidsstempel` | DTL | Lokal PLC-tid for skiftet |

Til HMI laves loggen som færdige tekstlinjer, **10 ad gangen**, i
`Sekvens_HMI.MinSekvens.LogVis[0..9]`. HMI vælger side med `LogSide` (0 = de nyeste 10,
1 = de næste 10 … 4), og `LogSider` angiver hvor mange sider der har indhold. Så overføres kun
10 linjer i stedet for 50. Linjeformat:

```
#0012 26.11 14:03:21 S03>S04 00:05:12 Trans  Opvarm
Nr    Dato  Klokken  Fra>Til TidIStep Årsag  Tekst for forladt step
```

Loggen kan slettes fra HMI (`Cmd_SletLog`).

## 10. Retain og spændingsgenkomst

| Data | Hvor | Retain |
|---|---|---|
| Aktivt step | `Sekvens_Data` | Ja |
| Steptimer | `Sekvens_Data` | Ja |
| Cyklustæller, log-løbenummer | `Sekvens_Data` | Ja |
| Log (50 linjer, ca. 4 kB) | `Sekvens_Data` | **Nej** som standard – kan slås til i DB'en |
| HMI-status og logtekster | `Sekvens_HMI` | Nej – genopbygges automatisk |
| Alarm, flanker | Instans-DB | Nej |

**Log og retain:** Som standard er loggen ikke retain og tømmes ved spændingsfald og STOP→RUN.
Den bevares stadig ved reinit af instans-DB'en, fordi den ligger i `Sekvens_Data`.
Skal loggen overleve spændingsfald, sættes flueben i **Retain** ud for `<navn>_Log` i
`Sekvens_Data`. Det koster ca. 4 kB retain-hukommelse pr. sekvens. Løbenummeret i loggen er
altid retain, så numrene fortsætter efter et spændingsfald.

### 10.1 Genstart-pause (`o_RestartHold`)

Genstart-pausen er en sikkerhedsfunktion: hvis PLC'en starter op, mens sekvensen stod midt i et
step, kører den **ikke** bare videre af sig selv. Den venter på, at en operatør tager stilling.

**Hvornår aktiveres den**

Steppet (`io_Data.Step`) er retain, så PLC'en husker, hvor sekvensen stod. Motoren har en intern
bit (`statInitDone`), som ikke er retain og derfor er FALSE efter:
- spændingsgenkomst
- STOP → RUN
- download med reinit af instans-DB'en

Ved første kald derefter gælder:
- Står sekvensen i **step 1..16**, aktiveres genstart-pausen.
- Står sekvensen i **step 0**, aktiveres den ikke – der er intet at genoptage.

**Under genstart-pause**

- Sekvensen står i det gemte step. Stepnummer, tekst og step bit er sat.
- Der sker ingen stepskift, og steptimeren står stille (fortsætter fra den gemte værdi).
- Skabelonen holder **alle aktuatorer slukket** – også dem der normalt må køre i pause
  (fx omrøreren via `tempUdgangOK_Pause`).
- `o_RestartHold` = TRUE og `o_Hold` = TRUE.
- HMI: lampen **GENSTART** blinker orange, og **TVING** er tilladt (`ForceTilladt`).

**Ud af genstart-pausen**

| Handling | Resultat |
|---|---|
| **Start** | Fortsætter i samme step. Startflanken bruges ikke også til et stepskift. |
| **Reset** | Afbryder og går til step 0. |
| **Tvang** | Går til det valgte step – nyttigt hvis processen har ændret sig, mens PLC'en var nede. |

- Det er **ikke** nok at slå *Pause* fra. Genstart-pausen er en separat tilstand – der skal
  trykkes Start, Reset eller Tving. *Auto-genstart* springer den heller ikke over.
- Er `i_Hold` / *Pause* stadig aktiv, når der trykkes Start, forsvinder genstart-pausen, men
  sekvensen står i almindelig pause: aktuatorer der må køre i pause tænder, resten først når
  pausen slås fra.

**Brug af `o_RestartHold`**

Statusudgang til eget program, fx:
- lampe eller melding "Sekvens venter på genstart"
- blokering af andre funktioner, indtil operatøren har kvitteret
- interlock af aktuatorer uden for FB_MinSekvens

Inde i FB_MinSekvens bruges den allerede til at slukke udgangene.

## 11. HMI-interface (`typ_SekvensHMI`)

**Kommandoer HMI → PLC.** `Cmd_xxx` er pulser: HMI sætter bit (SetBitInTag), PLC nulstiller den.

| Tag | Type | Funktion |
|---|---|---|
| `Cmd_Start` | Bool | Start / fortsæt |
| `Cmd_Reset` | Bool | Reset til step 0 |
| `Cmd_StepConfirm` | Bool | Næste step i step-mode |
| `Cmd_AlarmAck` | Bool | Kvittér timeout |
| `Cmd_Force` | Bool | Tving til `ForceStep` |
| `Cmd_SletLog` | Bool | Slet loggen |
| `ForceStep` | Int | Step der skal tvinges til (0..16) |
| `Sel_Hold` | Bool | Kontakt: pause |
| `Sel_StepMode` | Bool | Kontakt: step-for-step |
| `Sel_AutoRestart` | Bool | Kontakt: auto-genstart |
| `LogSide` | Int | Logside der vises i `LogVis` (0..4) |

**Tilladte knapper.** Indgangen `i_HMIKnapper` (Word, standard `16#00FF` = alle) bestemmer hvilke
HMI-knapper der er tilladt:

| Bit | Knap | Bit | Knap |
|---|---|---|---|
| 0 | Start | 4 | Step-mode + Næste step |
| 1 | Kvittér | 5 | Auto-genstart |
| 2 | Pause | 6 | Tving |
| 3 | Reset | 7 | Slet log |

Er en bit 0, ignorerer PLC'en kommandoen fra HMI, og en kontakt (`Sel_xxx`) slås fra. Masken
sendes til HMI i `Cfg_Knapper`, og faceplaten viser kun knapper der er tilladt af **både** PLC'en
og faceplate-instansen. Programmets egne indgange (`i_Start` osv.) påvirkes ikke.

**Status PLC → HMI**

| Tag | Type | Indhold |
|---|---|---|
| `Prefix` | String[20] | Sekvensens prefix |
| `Step` / `StepTekst` | Int / String | Aktivt step og beskrivelse |
| `StepTid_s` | Real | Tid i aktivt step [s] |
| `MaxTid_s` / `RestTid_s` | Real | Max tid og tid til timeout [s] (0 = ingen) |
| `TransOK` | Bool | Skiftebetingelsen for aktivt step er opfyldt |
| `Running`, `Hold`, `RestartHold`, `WaitConfirm` | Bool | Tilstand |
| `TimeoutAlarm` / `TimeoutStep` | Bool / Int | Alarm og hvilket step |
| `ForceTilladt` | Bool | Tvang fra HMI er tilladt nu |
| `ForceTekst` | String[40] | Tekst for `ForceStep` (tom = step ikke i brug) |
| `Cfg_Knapper` | Word | Tilladte knapper fra PLC (= `i_HMIKnapper`) |
| `AntalCyklus` | DInt | Gennemførte sekvenser |
| `StepAktiv[0..16]` | Bool | Step bits |
| `StepBrugt[0..16]` | Bool | Step i brug (til synlighed) |
| `Tekst[0..16]` | String | Alle steptekster |
| `MaxTidListe_s[0..16]` | Real | Max tid for alle step |
| `SidsteTid_s[0..16]` | Real | Seneste varighed af hvert step |
| `LogVis[0..9]` | String[100] | 10 loglinjer for `LogSide` |
| `LogSider` | Int | Antal logsider med indhold (1..5) |

Til WinCC Unified PC findes en trin-for-trin vejledning til faceplaten i mappen `Unified/`
(`Unified/Faceplate_Sekvens16.md`).

## 12. Interface – FB_Sekvens16

**Indgange**

| Navn | Type | Beskrivelse |
|---|---|---|
| `i_Prefix` | String[20] | Prefix i alarmtekst og på HMI |
| `i_Start` | Bool | Start / fortsæt (flanke) |
| `i_Hold` | Bool | Pause |
| `i_Reset` | Bool | Reset til step 0 |
| `i_StepMode` | Bool | Step-for-step |
| `i_StepConfirm` | Bool | Bekræft stepskift (flanke) |
| `i_AutoRestart` | Bool | Gentag sekvens |
| `i_AlarmAck` | Bool | Kvittér timeout |
| `i_JumpTo` | Int | Spring til step (0 = intet) |
| `i_ForceStep` | Int | Tvang: step 0..16 |
| `i_Force` | Bool | Tvang: udfør (flanke) |
| `i_HMIKnapper` | Word | Tilladte HMI-knapper, standard `16#00FF` (se afsnit 11) |

**Udgange**

| Navn | Type | Beskrivelse |
|---|---|---|
| `o_Step` | Int | Aktivt step |
| `o_StepBit` | Array[0..16] of Bool | Step bits |
| `o_StepEntry` | Bool | Puls ved nyt step |
| `o_StepTime` | Time | Steptimer |
| `o_StepTime_s` | Real | Steptimer i sekunder |
| `o_StepText` | String[40] | Tekst for aktivt step |
| `o_Running` | Bool | Sekvens kører |
| `o_Hold` | Bool | Pause aktiv |
| `o_RestartHold` | Bool | Pause efter spændingsgenkomst / reinit |
| `o_WaitConfirm` | Bool | Venter på bekræft (step-mode) |
| `o_Done` | Bool | Puls: sekvens gennemført |
| `o_CycleCount` | DInt | Antal gennemførte sekvenser |
| `o_TimeoutAlarm` | Bool | Timeout i step |
| `o_TimeoutStep` | Int | Step med timeout |

**InOut**

| Navn | Type | Kobles til |
|---|---|---|
| `io_Trans` | Array[0..16] of Bool | Skabelonens `#Trans` – skiftebetingelser |
| `io_Naeste` | Array[1..16] of Int | Skabelonens `#Naeste` – 0 = n+1, 1..16 = spring, 99 = slut |
| `io_MaxTid` | Array[1..16] of Time | Skabelonens `#MaxTid` – max tid pr. step |
| `io_Tekst` | Array[0..16] of String[40] | Skabelonens `#Tekst` – beskrivelse pr. step |
| `io_Data` | `typ_SekvensData` | `Sekvens_Data.<navn>` |
| `io_Log` | Array[0..49] of `typ_SekvensLog` | `Sekvens_Data.<navn>_Log` |
| `io_HMI` | `typ_SekvensHMI` | `Sekvens_HMI.<navn>` |

De fire konfigurations-arrays er InOut for at spare scantid: de overføres som reference i stedet for at blive kopieret ind i blokken hver cyklus. Blokken læser dem kun. HMI-stepoversigten (tekster, max tider, prefix) opdateres hvert sekund – det aktive step, steptid og status opdateres hver cyklus.

## 13. Eksempelsekvens i skabelonen

| Step | Tekst | Aktuatorer | Skiftebetingelse | Timeout |
|---|---|---|---|---|
| 0 | Hvile | – | Ingen fejl og tank tom | – |
| 1 | Fyld tank | V1 indløb | Niveau høj | 2 min |
| 2 | Start omrører | M1 | M1 kører i 2 s | 10 s |
| 3 | Opvarm | M1, varme | Temperatur OK | 30 min |
| 4 | Omrør 10 min | M1 | Steptimer ≥ 10 min | – |
| 5 | Tøm tank | V2 udløb | Niveau lav + 5 s | 3 min |

Step 5 har `Naeste = 99`, så sekvensen slutter efter step 5. Step 6–16 er ikke i brug.
Fejl giver pause. I pause slukkes alle aktuatorer undtagen omrøreren, som er sat op med `#tempUdgangOK_Pause`.

## 14. Import og ny sekvens – arbejdsgang

**Første gang:**
1. Importér kildefilerne 01 → 09 som *External source files* og kør *Generate blocks from source*
   i rækkefølge.
2. Sæt alarmteksten på `statPA_Timeout` i `FB_Sekvens16`.
3. Kontrollér i `Sekvens_Data` at `MinSekvens` er Retain. Sæt evt. også Retain på `MinSekvens_Log`.

**For hver ny sekvens:**
1. Kopiér `FB_MinSekvens` med et nyt navn (fx `FB_Tank2_Sekvens`) og opret en ny instans-DB.
2. Tilføj `Tank2 : "typ_SekvensData"` (Retain) og `Tank2_Log : Array[0..49] of "typ_SekvensLog"` (Retain valgfrit)
   i `Sekvens_Data`, og `Tank2 : "typ_SekvensHMI"` i `Sekvens_HMI`.
3. Ret ind- og udgange til anlæggets signaler.
4. Udfyld for hvert step: `#Tekst`, evt. `#MaxTid`, evt. `#Naeste` og `#Trans[n]`.
5. Sæt `#Naeste[sidste brugte step] := 99`.
6. Tilknyt step bits `#S[n]` til aktuatorerne i `REGION Udgange`.
7. Kald instans-DB'en i OB1 med `i_Prefix`, `io_Data`, `io_Log` og `io_HMI`.
8. Indsæt en ny instans af faceplaten `fp_Sekvens16` på HMI og kobl den til `Sekvens_HMI.Tank2`.
9. Test med step-for-step.
