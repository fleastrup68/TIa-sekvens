1.	Jeg skal have lavet en faceplate i unified PC v21 til FB_sekvens16. 
2.	Unified er et separat projekt, hvor jeg importer plc projkter via proxy
3.	Faceplaten skal vise stepnr. Og stepbeskrivelse. Når der trykkes på den skal der komme en popup
Der bruger hmi tag fra 03_typ_SekvensHMI.udt. Det skal være muligt at enable/disable, visning af HMI knapper, enten fra PLC eller opsætning på faceplate.
4.	der skal være 2 bruger rettigheder 1. operator som har adgang til Cmd_Start, Cmd_AlarmAck, Sel_Hold. 2. Superuser som har adgang til alt.
Tag		Type	Funktion
Cmd_Start	Bool	Start / fortsæt
Cmd_Reset	Bool	Reset til step 0
Cmd_StepConfirm	Bool	Næste step i step-mode
Cmd_AlarmAck	Bool	Kvittér timeout
Cmd_Force	Bool	Tving til ForceStep
Cmd_SletLog	Bool	Slet loggen
ForceStep	Int	Step der skal tvinges til (0..16)
Sel_Hold	Bool	Kontakt: pause
Sel_StepMode	Bool	Kontakt: step-for-step
Sel_AutoRestart	Bool	Kontakt: auto-genstart

5.	På popup skal man kunne se status på sekvens med tider mm. Og betjene den.
6.	Faceplater skal ikke være for stor, hvis der er mange der skal vises samtidig.
7.	Der må gerne være er rød på kant rundt på faceplate der vises/blinker når der er alarm
8.	Man må gerne kunne se log, med det er ikke et krav, der skal tages højde for mængde af data der udveksling med PLC. Man behøver ikke at kunne se alle 50 logs samtidig
10.	Det der har unified at gøre skal ligge github mappen ”Unified” den har jeg oprettet. I mappen er der en fil oplæg.md med oplæg til hvad der skal laves


Giv mig et oplæg, jeg tager gerne mod ideer

