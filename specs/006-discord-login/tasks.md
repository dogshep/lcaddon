# Tasks: Discord Login for Officers

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included. Losing access and letting in the wrong person are the worst failures, so those tests come first. No test calls Discord. No task starts until Shep approves this list.

- [ ] T001 Write tests for who a key belongs to: a link, a sign-in, one unused for 90 days, a link that is off, a removed officer, and officers saved before this feature. Then extend `whoIs`
- [ ] T002 Write tests for the Discord trip with a stand-in: a good code, a refused code, Discord down, an unexpected answer, and the token being revoked and never saved. Then build `api/src/setup/discord-login.ts`
- [ ] T003 [US1] Write tests for connecting and disconnecting: an account already used, an officer already connected, the shared link refused, and the last way in kept. Then build the calls
- [ ] T004 [US2] Write tests for signing in and out: a stranger refused with nothing saved, the 11th browser, and only a hash kept. Then build `api/src/auth/sign-in.ts` and add the open calls to `api/tests/access.test.ts`
- [ ] T005 [US3] Write tests that removing and resetting an officer end their link, connection and every sign-in, and leave other officers alone. Then extend `replace`
- [ ] T006 [US4] Write tests for turning off a link, refused while using that link. Then build the call
- [ ] T007 [US2] Build `web/src/sign-in.ts` and `web/src/pages/SignIn.tsx`, with tests for a wrong or missing `state`, an old attempt and **Cancel**
- [ ] T008 [US2] Add **Sign in with Discord** to Raid tools, shown only when it is set up
- [ ] T009 [US1] Add connect, turn off, reset and sign out to the officer list, and hide **Copy my link** for sign-ins
- [ ] T010 Add browser tests on a computer and a phone with a stand-in for Discord: connect, sign in elsewhere, reset, and a raider seeing no change
- [ ] T011 Update `docs/officer-guide.md`, `docs/azure-setup.md`, `docs/roadmap.md` and principle III of the constitution
- [ ] T012 After release, Shep does the setup, connects, and signs in on a phone before other officers are told

## Order

T001 and T002 come first. T003 to T006 need them, and T007 to T009 need the calls. Everything is released together and stays hidden until T012.
