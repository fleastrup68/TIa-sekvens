// =============================================================================
// fp_SekvensPopup - scripts
// Kopiér KROPPEN af hver funktion ind i den funktion, som TIA-script-editoren
// opretter for elementet (funktionsnavn og parametre laves af editoren).
// Farver er ARGB: 0xAARRGGBB
// =============================================================================


// -----------------------------------------------------------------------------
// Vis_Fane
// Element: Btn_Fane_Status / Btn_Fane_Betjening / Btn_Fane_Log
//          -> Events -> Click left mouse button
// Ret VALGT til knappens eget navn. Ny fane: tilføj navnet i FANER i ALLE
// fanebladsknapper, og lav Btn_Fane_<Navn> + Grp_<Navn>.
// -----------------------------------------------------------------------------
function Vis_Fane(item) {
    const FANER = ['Status', 'Betjening', 'Log'];
    const VALGT = 'Status';                     // <- ret pr. knap

    for (const f of FANER) {
        const aktiv = (f === VALGT);
        Faceplate.Items('Grp_' + f).Visible = aktiv;
        Faceplate.Items('Btn_Fane_' + f).BackColor = aktiv ? 0xFF2F6FB0 : 0xFFD0D0D0;
        Faceplate.Items('Btn_Fane_' + f).ForeColor = aktiv ? 0xFFFFFFFF : 0xFF000000;
    }
}


// -----------------------------------------------------------------------------
// Knap_Synlig
// Element: hver betjeningsknap -> Properties -> Visible -> Dynamization: Script
// Trigger: Tags  Seq.Cfg_Knapper  (+ property Knapper hvis editoren tilbyder det)
// Ret BIT til knappens bit:
//   0 Start, 1 Kvittér, 2 Pause, 3 Reset, 4 Step-mode/Næste step,
//   5 Auto-genstart, 6 Tving, 7 Slet log
// Synlig kun hvis biten er 1 i BÅDE PLC (Cfg_Knapper) og faceplate (Knapper).
// -----------------------------------------------------------------------------
function Knap_Synlig(item) {
    const BIT = 0;                              // <- ret pr. knap
    const plc = Tags('Seq.Cfg_Knapper').Read();
    const fp  = Faceplate.Properties.Knapper;
    return ((plc & fp) & (1 << BIT)) !== 0;
}


// -----------------------------------------------------------------------------
// Tving_Enabled
// Element: Btn_Tving -> Properties -> Enabled -> Dynamization: Script
// Trigger: Tags  Seq.ForceTilladt, Seq.ForceTekst
// Tving kun når PLC tillader det og valgt step er i brug.
// -----------------------------------------------------------------------------
function Tving_Enabled(item) {
    return Tags('Seq.ForceTilladt').Read() && Tags('Seq.ForceTekst').Read() !== '';
}


// -----------------------------------------------------------------------------
// Tilstand_Tekst
// Element: Txt_Tilstand -> Properties -> Text -> Dynamization: Script
// Trigger: Tags  Seq.Running, Seq.Hold, Seq.RestartHold, Seq.WaitConfirm
// -----------------------------------------------------------------------------
function Tilstand_Tekst(item) {
    if (Tags('Seq.RestartHold').Read()) { return 'GENSTART - tryk Start eller Reset'; }
    if (Tags('Seq.Hold').Read())        { return 'PAUSE'; }
    if (Tags('Seq.WaitConfirm').Read()) { return 'VENTER - Næste step'; }
    if (Tags('Seq.Running').Read())     { return 'KØRER'; }
    return 'HVILE';
}


// -----------------------------------------------------------------------------
// Log_Nyere  (◀)
// Element: Btn_LogNyere -> Events -> Click left mouse button
// Enabled: tag-dynamisering Seq.LogSide > 0
// -----------------------------------------------------------------------------
function Log_Nyere(item) {
    const t = Tags('Seq.LogSide');
    t.Write(Math.max(0, t.Read() - 1));
}


// -----------------------------------------------------------------------------
// Log_Aeldre  (▶)
// Element: Btn_LogAeldre -> Events -> Click left mouse button
// -----------------------------------------------------------------------------
function Log_Aeldre(item) {
    const t = Tags('Seq.LogSide');
    const sider = Tags('Seq.LogSider').Read();
    t.Write(Math.min(sider - 1, t.Read() + 1));
}


// -----------------------------------------------------------------------------
// Log_Aeldre_Enabled
// Element: Btn_LogAeldre -> Properties -> Enabled -> Dynamization: Script
// Trigger: Tags  Seq.LogSide, Seq.LogSider
// -----------------------------------------------------------------------------
function Log_Aeldre_Enabled(item) {
    return Tags('Seq.LogSide').Read() < Tags('Seq.LogSider').Read() - 1;
}


// -----------------------------------------------------------------------------
// Log_SideTekst
// Element: Txt_LogSide -> Properties -> Text -> Dynamization: Script
// Trigger: Tags  Seq.LogSide, Seq.LogSider
// -----------------------------------------------------------------------------
function Log_SideTekst(item) {
    return 'Side ' + (Tags('Seq.LogSide').Read() + 1) + ' / ' + Tags('Seq.LogSider').Read();
}
