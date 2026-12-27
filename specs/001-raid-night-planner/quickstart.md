# Quickstart: checking the Raid Night Planner

## What is needed

- Node.js 22, the Azure Functions tools and the Static Web Apps command line tool
- The local storage emulator (Azurite)
- For release: an Azure account that Shep owns

T001 to T004 add the exact setup commands to the README.

## Checks before release

1. **Import**: create a night from a real event and sheet. Every signup and reserve matches the two sites.
2. **Split 28 people** into two 20-player raids: 14 each and 6 open spots each.
3. **Contested loot**: four people reserve one item. They end up two and two when roles allow.
4. **Lock**: lock the night, then change a signup in Raid-Helper. The rosters stay, and a flag appears.
5. **Thursday**: finish Tuesday, then split Thursday. Nobody changes raid.
6. **Outage**: block softres.it. The page shows the last good data, and a pasted CSV still loads.
7. **Access**: open the page without the officer link. Nothing can be edited, and no Discord ID appears in the page's data.
8. **Phone**: a raider finds their raid within 30 seconds.
