# Tasks: Raider role and signup reminders

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included. Tests use made-up people and a stand-in for Discord.

## Check first (can be done before approval, nothing to build)

- [ ] T001 (Shep) Make the Raider role with a few testers, run `/set raider_roles`, then on a test signup try `/unsigned` with `list`, and then an announcement that DMs the unsigned. Note whether Raid-Helper asks for Premium
- [ ] T002 On the test forum, find out whether creating an event through the API can set that announcement

## Build

- [ ] T003 Write tests for who is added and who has stopped raiding, then add the rule in `shared`
- [ ] T004 Write tests for the Discord calls (only the saved role, "slow down", no IDs or key saved or logged), then add `discord-bot.ts`
- [ ] T005 Add the role choice to Settings, refusing roles that can moderate or that the bot can't give
- [ ] T006 Add the roles after a night is finished or corrected, and let the timer finish what is left
- [ ] T007 Add the **Raider role** tab to Attendance, with tests that only officers get it and a browser test
- [ ] T008 Add the reminder switch to weekly raids, with tests for one reminder in 24 hours and for the quiet hours (depends on T002)
- [ ] T009 Update the setup, officer and raider guides and the roadmap
- [ ] T010 (Shep) Set up the bot, and check the role and one real reminder
