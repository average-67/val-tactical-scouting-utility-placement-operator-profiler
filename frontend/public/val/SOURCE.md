# Source of the images in this folder

All images come from Riot Games' VALORANT Public Content Catalog, which Riot publishes as free to use (https://developer.riotgames.com/docs/valorant, file `PublicContentCatalog-release-08.09.zip` from `valorant.dyn.riotcdn.net/x/content-catalog/`). Only the files the app uses are kept, resized and converted to WebP (agent portraits 128 px, ability icons 64 px, role icons 64 px, the Operator 512 px wide).

- `<agent>.webp`: `Characters/<id>.png`
- `ability/<ability>.webp`: `Abilities/<id>_<slot>.png`, named by the ability's name as the API spells it
- `role-<role>.webp`: `CharacterRoles/<id>.png`
- `operator.webp`: `Weapons/A03B24D3-4319-996D-0F8C-94BBFBA1DFC7.png`
- `list-<map>.webp`, `map-<map>.webp`: `Maps/<id>_listview.png` and `Maps/<id>.png`

Not in release 08.09 of the catalog, so not here: agents Tejo, Vyse, Waylay and Veto; maps Abyss, Corrode and Summit; the abilities of those agents. The app shows a monogram or a plain tile for them.

Riot's legal notice is shown in the app footer. These images are Riot Games' property.
