// =============================================================================
// fp_SekvensMain - scripts
// Kopiér KROPPEN af hver funktion ind i den funktion, som TIA-script-editoren
// opretter for elementet (funktionsnavn og parametre laves af editoren).
// Farver er ARGB: 0xAARRGGBB
// =============================================================================


// -----------------------------------------------------------------------------
// Lampe_Farve
// Element: Lampe -> Properties -> Background color -> Dynamization: Script
// Trigger: Tags  Seq.Running, Seq.Hold, Seq.RestartHold
// -----------------------------------------------------------------------------
function Lampe_Farve(item) {
    if (Tags('Seq.RestartHold').Read()) {
        return 0xFFFF8C00;   // orange: genstart-pause - afventer Start/Reset
    }
    if (Tags('Seq.Hold').Read()) {
        return 0xFFFFD700;   // gul: pause
    }
    if (Tags('Seq.Running').Read()) {
        return 0xFF00B050;   // grøn: kører
    }
    return 0xFFA0A0A0;       // grå: hvile (step 0)
}


// -----------------------------------------------------------------------------
// Aaben_Popup
// Element: Btn_Aaben -> Events -> Click left mouse button
// Åbner fp_SekvensPopup med samme HMI-tag som denne instans.
// Tjek syntaksen mod script-editorens snippet "Open faceplate in popup".
// -----------------------------------------------------------------------------
function Aaben_Popup(item) {
    const hmiTag  = Faceplate.Properties.HMITag;     // fx 'Sekvens_HMI_MinSekvens'
    const titel   = Faceplate.Properties.Titel;
    const knapper = Faceplate.Properties.Knapper;
    const prefix  = Tags('Seq.Prefix').Read();

    if (hmiTag === '') {
        HMIRuntime.Trace('fp_SekvensMain: property HMITag er ikke udfyldt');
        return;
    }

    // Interface-mapping: interface-navn i popup -> HMI-tag / værdi
    const iface = {
        Seq: hmiTag,
        Titel: titel,
        Knapper: knapper
    };

    // Typenavn inkl. version - ret ved ny release af fp_SekvensPopup
    UI.OpenFaceplateInPopup('fp_SekvensPopup_V_1_0_0', prefix + '  ' + titel, iface);
}
