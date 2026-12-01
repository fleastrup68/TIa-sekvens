# WinCC Unified PC V21 – faceplate til FB_Sekvens16

Kræver PLC-version **FB_Sekvens16 v2.5** / **typ_SekvensHMI v1.1** (LogVis, LogSide, Cfg_Knapper,
ForceTekst).

## 1. Overblik

| Faceplate-type | Indhold | Størrelse |
|---|---|---|
| `fp_SekvensMain` | Prefix, stepnr, steptekst, statuslampe, rød alarmramme. Klik åbner popup | 260 × 44 px |
| `fp_SekvensPopup` | Fanerne **Status**, **Betjening**, **Log** (kan udvides) | 520 × 600 px |

```
fp_SekvensMain (mange på samme skærm)
┌──────────────────────────────────┐
│ SPVA12  Tank 1             ●     │   prefix, titel, statuslampe
│ 03  Opvarm                       │   stepnr, steptekst
└──────────────────────────────────┘   ramme blinker rød ved timeout-alarm
            │ klik
            ▼
fp_SekvensPopup
┌────────────────────────────────────────────┐
│ [ Status ] [ Betjening ] [ Log ]           │
├────────────────────────────────────────────┤
│  (indhold for valgt fane)                  │
└────────────────────────────────────────────┘
```

Begge typer har interface-tagget `Seq` af typen `typ_SekvensHMI`. Popup'en får samme HMI-tag
som hovedfaceplaten, så der kun skal kobles ét tag pr. sekvens.

**Datamængde:** hovedfaceplaten bruger kun 7 tags (`Prefix`, `Step`, `StepTekst`, `Running`,
`Hold`, `RestartHold`, `TimeoutAlarm`). Popup'en læser kun data mens den er åben, og loggen er
10 linjer ad gangen (ca. 1 kB) i stedet for 50.

Scripts ligger i [scripts/](scripts/) og kopieres ind i TIA.

---

## 2. Forudsætninger i Unified-projektet (PLC-proxy)

1. Opdatér PLC-projektet til v2.5, oversæt, og opdatér **PLC-proxyen** i Unified-projektet,
   så `typ_SekvensHMI` v1.1 og `Sekvens_HMI` kendes.
2. Opret en tagtabel `Sekvenser` og træk `Sekvens_HMI.MinSekvens` ind fra proxyen. Der oprettes
   ét struktureret HMI-tag, fx `Sekvens_HMI_MinSekvens`. Acquisition cycle **1 s**.
3. Notér HMI-tagnavnet – det skal skrives på hovedfaceplaten (property `HMITag`).

> Kan `typ_SekvensHMI` ikke vælges som datatype i faceplate-interfacet (proxy-begrænsning),
> så opret en HMI-UDT med samme medlemmer og brug den. Medlemmerne fremgår af
> `03_typ_SekvensHMI.udt`.

Ændres `typ_SekvensHMI` senere: opdatér proxyen, opdatér datatypen i begge faceplate-typer
og release en ny version.

---

## 3. Brugerrettigheder

Opret i Unified-projektet under **Security settings → Users and roles**:

| Function right | Bruges til |
|---|---|
| `Sekvens_Betjen` | Start, Kvittér, Pause |
| `Sekvens_Service` | Reset, Step-mode, Næste step, Auto-genstart, Tving, Slet log |

| Rolle | Function rights |
|---|---|
| **Operator** | `Sekvens_Betjen` |
| **Superuser** | `Sekvens_Betjen` + `Sekvens_Service` |

Sæt function right på hver knap under **Properties → Security → Authorization**
(se tabellen i afsnit 5.2). Uden login kan man kun se – betjening beder om login.
Fanebladsknapper og log-bladring har ingen rettighed (kun visning).

---

## 4. `fp_SekvensMain`

Projektbibliotek → **Types** → *Add new type* → **Faceplate**. Størrelse **260 × 44 px**.

### Interface

| Art | Navn | Datatype | Standard | Bruges til |
|---|---|---|---|---|
| Tag | `Seq` | `typ_SekvensHMI` | | Sekvensens HMI-data |
| Property | `Titel` | WString | `''` | Navn der vises, fx `Tank 1` |
| Property | `HMITag` | WString | `''` | Navnet på HMI-tagget, fx `Sekvens_HMI_MinSekvens` – sendes til popup'en |
| Property | `Knapper` | UInt | `255` | Tilladte knapper fra faceplaten (samme bits som PLC) |

### Elementer

| Navn | Element | Pos / str. | Dynamisering |
|---|---|---|---|
| `Ramme` | Rektangel | 0,0 / 260×44 | Baggrund mørkegrå. **Border width 3**. Border color: tag-dynamisering `Seq.TimeoutAlarm` – 0 = grå, 1 = **rød, flashing** |
| `Txt_Prefix` | Tekst | 6,3 / 70×18 | Text = `Seq.Prefix`, fed |
| `Txt_Titel` | Tekst | 80,3 / 150×18 | Text = property `Titel` |
| `Lampe` | Cirkel Ø14 | 238,5 | Background color = script `Lampe_Farve` (scripts/fp_SekvensMain.js) |
| `IO_Step` | I/O-felt, output | 6,22 / 28×18 | `Seq.Step`, format `00` |
| `Txt_StepTekst` | Tekst | 38,22 / 216×18 | `Seq.StepTekst` |
| `Btn_Aaben` | Knap, transparent, uden ramme | 0,0 / 260×44 (øverst) | Event *Click left mouse button* → script `Aaben_Popup` |

Statuslampe: grøn = kører, gul = pause, orange = genstart-pause, grå = hvile (step 0).

Release version.

---

## 5. `fp_SekvensPopup`

Ny faceplate-type, **520 × 600 px**.

### Interface

| Art | Navn | Datatype | Standard |
|---|---|---|---|
| Tag | `Seq` | `typ_SekvensHMI` | |
| Property | `Titel` | WString | `''` |
| Property | `Knapper` | UInt | `255` |

### Faner

Øverst tre knapper `Btn_Fane_Status`, `Btn_Fane_Betjening`, `Btn_Fane_Log` (160×32).
Under dem tre **grupper** på samme plads (520×550): `Grp_Status`, `Grp_Betjening`, `Grp_Log`.
Kun `Grp_Status` er Visible fra start.

Hver fanebladsknap kalder scriptet `Vis_Fane` (scripts/fp_SekvensPopup.js) med sit navn.

**Ny fane senere:** lav knap `Btn_Fane_<Navn>` + gruppe `Grp_<Navn>`, og tilføj navnet i
listen `FANER` i scriptet (i alle fanebladsknapperne). Fx en fane **Stepoversigt** med
`Seq.Tekst[n]`, `Seq.StepAktiv[n]`, `Seq.MaxTidListe_s[n]`, `Seq.SidsteTid_s[n]` – de data
findes allerede i PLC'en.

### 5.1 Fane Status (`Grp_Status`)

| Element | Tag | Format / dynamisering |
|---|---|---|
| Overskrift | `Seq.Prefix` + property `Titel` | Fed |
| I/O-felt Step | `Seq.Step` | `00` |
| Tekst | `Seq.StepTekst` | |
| Tilstandstekst | script `Tilstand_Tekst` | HVILE / KØRER / PAUSE / GENSTART / VENTER |
| Lampe "Skift OK" | `Seq.TransOK` | grøn / grå |
| I/O-felt Tid i step | `Seq.StepTid_s` | 1 decimal, "s" |
| I/O-felt Max | `Seq.MaxTid_s` | 0 decimaler. Visible: `Seq.MaxTid_s > 0` |
| I/O-felt Rest | `Seq.RestTid_s` | 1 decimal. Visible: `Seq.MaxTid_s > 0` |
| Bar | Value `Seq.StepTid_s`, Max `Seq.MaxTid_s` | Visible: `Seq.MaxTid_s > 0` |
| Alarm-tekst | "Timeout i step" + `Seq.TimeoutStep` | Visible: `Seq.TimeoutAlarm`, rød |
| I/O-felt Cyklusser | `Seq.AntalCyklus` | |

### 5.2 Fane Betjening (`Grp_Betjening`)

| Knap / element | Handling | Bit | Authorization | Visible | Enabled |
|---|---|---|---|---|---|
| **Start** | SetBitInTag `Seq.Cmd_Start` | 0 | `Sekvens_Betjen` | `Knap_Synlig(0)` | |
| **Kvittér** | SetBitInTag `Seq.Cmd_AlarmAck` | 1 | `Sekvens_Betjen` | `Knap_Synlig(1)` | `Seq.TimeoutAlarm` |
| **Pause** (switch) | `Seq.Sel_Hold` | 2 | `Sekvens_Betjen` | `Knap_Synlig(2)` | |
| **Reset** | SetBitInTag `Seq.Cmd_Reset` | 3 | `Sekvens_Service` | `Knap_Synlig(3)` | |
| **Step-mode** (switch) | `Seq.Sel_StepMode` | 4 | `Sekvens_Service` | `Knap_Synlig(4)` | |
| **Næste step** | SetBitInTag `Seq.Cmd_StepConfirm` | 4 | `Sekvens_Service` | `Knap_Synlig(4)` | `Seq.WaitConfirm` |
| **Auto-genstart** (switch) | `Seq.Sel_AutoRestart` | 5 | `Sekvens_Service` | `Knap_Synlig(5)` | |
| I/O-felt Tving til | `Seq.ForceStep`, min 0, max 16 | 6 | `Sekvens_Service` | `Knap_Synlig(6)` | |
| Tekst ved Tving til | `Seq.ForceTekst` (tom = "ikke i brug") | 6 | | `Knap_Synlig(6)` | |
| **Tving** | SetBitInTag `Seq.Cmd_Force` | 6 | `Sekvens_Service` | `Knap_Synlig(6)` | script `Tving_Enabled` |

Knappen vises kun når biten er 1 i **både** `Seq.Cfg_Knapper` (PLC, `i_HMIKnapper`) **og**
property `Knapper` (faceplate). Scriptet `Knap_Synlig` findes i scripts/fp_SekvensPopup.js – kopiér
det til *Visible* på hver knap og ret bit-nummeret.

| Bit | Knap | Bit | Knap |
|---|---|---|---|
| 0 | Start | 4 | Step-mode + Næste step |
| 1 | Kvittér | 5 | Auto-genstart |
| 2 | Pause | 6 | Tving |
| 3 | Reset | 7 | Slet log |

Eksempel: Faceplate uden Tving og Slet log → property `Knapper` = 63 (16#3F).
PLC'en kan selv spærre via `i_HMIKnapper` – en spærret kommando ignoreres også i PLC'en.

### 5.3 Fane Log (`Grp_Log`)

```
┌────────────────────────────────────────────────────┐
│ #0012 26.11 14:03:21 S03>S04 00:05:12 Trans  Opvarm│  10 linjer
│ ...                                                │
├────────────────────────────────────────────────────┤
│ [◀ Nyere]      Side 1 / 3      [Ældre ▶] [Slet log]│
└────────────────────────────────────────────────────┘
```

| Element | Tag / script | Bemærkning |
|---|---|---|
| 10 tekstfelter `Txt_Log0..9` | `Seq.LogVis[0]` … `Seq.LogVis[9]` | Skrifttype **Consolas 11** (kolonnerne flugter), 500×22 |
| Knap **◀ Nyere** | script `Log_Nyere` | Enabled: `Seq.LogSide > 0` |
| Tekst side | script `Log_SideTekst` | "Side 1 / 3" |
| Knap **Ældre ▶** | script `Log_Aeldre` | Enabled: script `Log_Aeldre_Enabled` |
| Knap **Slet log** | SetBitInTag `Seq.Cmd_SletLog` | Bit 7, `Sekvens_Service`, Visible `Knap_Synlig(7)` |

PLC'en fylder `LogVis` med de 10 linjer for den valgte `LogSide` (0 = nyeste).
`LogSide` ligger i PLC'en – åbner to klienter samme sekvens, bladrer de på samme side.

Release version.

---

## 6. Brug på et skærmbillede

1. Træk `fp_SekvensMain` ind (gerne mange i et gitter – 260×44 giver fx 6 × 20 på 1920×1080).
2. Interface `Seq` → HMI-tagget, fx `Sekvens_HMI_MinSekvens`.
3. Property `HMITag` → **samme navn som tekst**: `Sekvens_HMI_MinSekvens`.
4. Property `Titel` → fx `Tank 1`. Evt. `Knapper` → 63 for at skjule Tving og Slet log.

Ny sekvens = ny linje i `Sekvens_HMI` (PLC) → opdatér proxy → nyt HMI-tag → ny `fp_SekvensMain`-instans.

---

## 7. Ting der skal tjekkes i V21

Unified-scripting er ikke testet her (TIA V21 er ikke på denne PC). Punkter at kontrollere:

1. **Åbn popup:** indsæt kaldet via script-editorens **snippet** for *Open faceplate in popup*
   og sammenlign med `Aaben_Popup` – brug snippet'ens syntaks, hvis den afviger. Faceplate-typens
   navn indeholder versionen (fx `fp_SekvensPopup_V_1_0_0`) og skal rettes ved ny release.
2. **Tag- og property-adgang i faceplate-scripts:** træk `Seq.Cfg_Knapper` og property `Knapper`
   ind fra interfacet i script-editoren – så indsætter editoren den korrekte skrivemåde
   (scripts bruger `Tags('Seq.xxx')` og `Faceplate.Properties.xxx`).
3. **Fane-skift:** scriptet bruger `Faceplate.Items('Grp_xxx').Visible`. Virker det ikke, så
   brug en property/lokal tag `Fane` og sæt *Visible* på grupperne med en tag-dynamisering.
4. **Properties til popup:** kan `Titel`/`Knapper` ikke sendes med i popup-kaldet, så lad dem
   være på standardværdi i popup'en og styr knapperne kun fra PLC'en (`i_HMIKnapper`).

## 8. Test (PLCSIM Advanced + Unified PC Runtime)

1. `fp_SekvensMain` viser prefix, step og tekst. Klik → popup åbner på Status.
2. Uden login: alle betjeningsknapper beder om login.
3. Login Operator: Start, Kvittér, Pause virker – Reset/Tving osv. afvises.
4. Login Superuser: alt virker.
5. `i_HMIKnapper := 16#003F` i PLC → Tving og Slet log forsvinder.
6. Property `Knapper` = 251 (bit 2 = 0) → Pause forsvinder på den instans.
7. Lad et step med `MaxTid` løbe ud → rammen på `fp_SekvensMain` blinker rødt, Kvittér fjerner det.
8. Kør mere end 10 stepskift → Log viser "Side 1 / 2", Ældre ▶ viser de næste.
