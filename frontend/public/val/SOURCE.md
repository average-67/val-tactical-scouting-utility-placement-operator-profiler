# Source of the images in this folder

All images come from Riot Games' VALORANT Public Content Catalog, which Riot publishes as free to use (https://developer.riotgames.com/docs/valorant, file `PublicContentCatalog-release-13.11.zip` from `valorant.dyn.riotcdn.net/x/content-catalog/`). Only the files the app uses are kept, resized and converted to WebP (agent icons 128 px, full portraits 420 px high in `portrait/`, ability icons 64 px, role icons 64 px, the Operator 512 px wide).

- `agent/<agent>.webp`: `Characters/<id>.png`
- `ability/<ability>.webp`: `Abilities/<id>_<slot>.png`, named by the ability's name as the API spells it
- `agent/role-<role>.webp`: `CharacterRoles/<id>.png`
- `weapon/operator.webp`: `Weapons/A03B24D3-4319-996D-0F8C-94BBFBA1DFC7.png`
- `weapon/outlaw.webp`: `Weapons/5F0AAF7A-4289-3998-D5FF-EB9A5CF7EF5C.png`; `weapon/marshal.webp`: `Weapons/C4883E50-4494-202C-3EC3-6B8A9284F00B.png`; `weapon/odin.webp`: `Weapons/63E6C2B6-4A8E-869C-3D4C-E38355226584.png`; `weapon/judge.webp`: `Weapons/EC845BF4-4F79-DDDA-A3DA-0DB3774B2794.png` (trimmed, 512 px wide); `weapon/classic.webp`: `Weapons/C5DE005C-4BDC-26A7-A47D-C295EAAAE9D8.png`; `weapon/spectre.webp`: `Weapons/462080D1-4035-2937-7C09-27AA2A5C27A7.png`; `weapon/vandal.webp`: `Weapons/9C82E19D-4575-0200-1A81-3EACF00CF872.png` (the same way; with the Odin, Judge and Operator they stand for the six buy tiers on the Power weapons page)
- `map/list-<map>.webp`, `map/<map>.webp`: `Maps/<id>_listview.png` and `Maps/<id>.png`
- `map/splash-<map>.webp`: `Maps/<id>_splash.png`, each map's id matched to its name in the catalog's `maps` list; resized to 1600 by 900 px, WebP quality 75, 70-166 KB each (about 1.4 MB for the 13). Ascent's is the earlier copy from the design reference (`scout-design-v4/assets/val/`). They are the page-header art: the chosen map's splash, or a collage of seven of them (`src/lib/game/head-maps.ts`) when no map is chosen. Pages whose answer already shows an agent portrait leave it out.

Release 13.11 added agents Tejo, Vyse and Waylay (icon, portrait, abilities) and maps Abyss, Corrode and Summit (`map/<map>.webp`, `map/list-<map>.webp`). Their minimaps were checked against the API frame: with the catalog's `xMultiplier`/`xScalarToAdd`/`yMultiplier`/`yScalarToAdd` (u from the game y, v from the game x), 99% (Abyss), 98% (Corrode) and 95% (Summit) of the API outline cells fall on the minimap image, against 99-100% for the older maps.

Still without an image: Astra's `stars` (no ability icon, the app shows a monogram). Weapons: the five the Power weapons page can switch to (Operator, Outlaw, Odin, Judge, Marshal) and the Classic, Spectre and Vandal for the buy tiers are kept, with the Phantom (`EE8E8D15-496B-07AC-E5F6-8FAE5D4C7B1A`), Ghost (`1BAA85B4-4C70-1284-64BB-6481DFC3BB4E`), Sheriff (`E336C6B8-418D-9340-D77F-7A9E4CFE0702`), Frenzy (`44D4E95C-4157-0037-81B2-17841BF2E8E3`) and Shorty (`42DA8CCC-40D5-AFFC-BEEC-15AA47B42EDA`) for each player's gun picks on the Players page (trimmed, 512 px wide).

Riot's legal notice is shown in the app footer. These images are Riot Games' property.
