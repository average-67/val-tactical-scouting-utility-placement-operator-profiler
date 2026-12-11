# Source of the images in this folder

All images come from Riot Games' VALORANT Public Content Catalog, which Riot publishes as free to use (https://developer.riotgames.com/docs/valorant, file `PublicContentCatalog-release-13.11.zip` from `valorant.dyn.riotcdn.net/x/content-catalog/`). Only the files the app uses are kept, resized and converted to WebP (agent icons 128 px, full portraits 420 px high in `portrait/`, ability icons 64 px, role icons 64 px, the Operator 512 px wide).

- `<agent>.webp`: `Characters/<id>.png`
- `ability/<ability>.webp`: `Abilities/<id>_<slot>.png`, named by the ability's name as the API spells it
- `role-<role>.webp`: `CharacterRoles/<id>.png`
- `operator.webp`: `Weapons/A03B24D3-4319-996D-0F8C-94BBFBA1DFC7.png`
- `list-<map>.webp`, `map-<map>.webp`: `Maps/<id>_listview.png` and `Maps/<id>.png`

Release 13.11 added agents Tejo, Vyse and Waylay (icon, portrait, abilities) and maps Abyss, Corrode and Summit (`map-`, `list-`). Their minimaps were checked against the API frame: with the catalog's `xMultiplier`/`xScalarToAdd`/`yMultiplier`/`yScalarToAdd` (u from the game y, v from the game x), 99% (Abyss), 98% (Corrode) and 95% (Summit) of the API outline cells fall on the minimap image, against 99-100% for the older maps.

Still without an image: Astra's `stars` (no ability icon, the app shows a monogram). Weapons: the API names only the Operator, so only `operator.webp` is kept.

Riot's legal notice is shown in the app footer. These images are Riot Games' property.
