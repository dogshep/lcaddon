-- Run from the addon folder: lua5.1 tests/run.lua
package.path = "tests/?.lua;" .. package.path
local World = require("world")

local failed, passed = 0, 0
local function test(name, run)
  local ok, problem = xpcall(run, debug.traceback)
  if ok then passed = passed + 1 else
    failed = failed + 1
    print("FAILED: " .. name .. "\n" .. problem .. "\n")
  end
end
local function same(got, want)
  if got ~= want then error(("got  %s\nwant %s"):format(tostring(got), tostring(want)), 2) end
end
local function has(text, part)
  if not (text or ""):find(part, 1, true) then error(("no %q in:\n%s"):format(part, tostring(text)), 2) end
end
local function names(list)
  local out = {}
  for _, x in ipairs(list) do out[#out + 1] = x.name or x.member.name end
  table.sort(out)
  return table.concat(out, ", ")
end

local file = assert(io.open("../shared/tests/night-sample.txt"))
local SAMPLE = file:read("*a")
file:close()
local LC = World.new("Dana Reed").LC

-- A night with one raid of the given people, five to a group.
local function nightOf(people, id)
  local lines = {
    "LASTCALL;1", ("night;%s;Test night;2027-01-05T23:15:00Z"):format(id or "n-1"),
    "raid;1;Raid 1;20;s",
  }
  for i, name in ipairs(people) do
    lines[#lines + 1] = ("in;1;%d;%s;Mage;Fire;ranged"):format(math.ceil(i / 5), name)
  end
  lines[#lines + 1] = "end;" .. #lines
  return table.concat(lines, "\n")
end
local function crowd(n)
  local people = {}
  for i = 1, n do people[i] = ("%s Tester"):format(string.char(64 + i) .. "nna") end
  return people
end

test("reads the planner's sample", function()
  local night = assert(LC.NightText.read(SAMPLE))
  same(night.title, "Hyjal Summit, Tue Jan 5")
  same(#night.raids, 2)
  local raid = night.raids[1]
  same(raid.name .. raid.size .. raid.sheet, "Raid 120abc123")
  same(names(raid.people), "Kev, Moro Dawnhoof, Sela Ashwind")
  same(raid.people[3].known, false)
  same(raid.people[3].group, 2)
  same(names(night.bench), "Wisp Emberfall")
  same(#night.sheets.abc123.reserves, 3)
  same(#raid.jobs, 2)
  same(raid.jobs[1].name, "Kathris")
  same(#raid.jobs[1].jobs, 1)
  same(#raid.jobs[1].jobs[1].places, 3)
  same(raid.jobs[1].jobs[1].places[2].person, nil)
  same(#night.raids[2].jobs, 0)
  same(night.sheets.abc123.reserves[3].name, "Élan Brightmane")
end)

test("reads Windows lines, blank lines, new kinds of lines and extra fields", function()
  local text = SAMPLE:gsub("end;13", "job;1;;Sheep;1;Moon;Moro Dawnhoof;\nend;14")
    :gsub(";20;abc123", ";20;abc123;new")
  assert(LC.NightText.read(text:gsub("\n", "\r\n") .. "\r\n\r\n"))
end)

test("refuses a paste that is cut off, changed, newer or something else", function()
  local function refuses(text, why)
    local night, problem = LC.NightText.read(text)
    same(night, nil)
    has(problem, why)
  end
  refuses(SAMPLE:gsub("end;17\n", ""), "Part of the text is missing")
  refuses(SAMPLE:gsub("bench[^\n]*\n", ""), "Part of the text is missing")
  refuses(SAMPLE:gsub("LASTCALL;1", "LASTCALL;2"), "Update the addon")
  refuses(SAMPLE:gsub("in;2;1", "in;9;1"), "Line 12 could not be read")
  refuses("LASTCALL-LOOT;1\nend;1", "not a night from the planner")
  refuses("", "not a night from the planner")
  refuses(nil, "not a night from the planner")
end)

test("finds people by full name, whatever the capitals, accents and spaces", function()
  local people = { { name = "Élan Brightmane", known = true }, { name = "Moro  Dawnhoof", known = true } }
  local match = LC.Compare.match(people,
    { { name = "élan brightmane" }, { name = "Moro Dawnhoof" }, { name = "Pug One" } })
  same(#match.missing, 0)
  same(names(match.extra), "Pug One")
end)

test("uses a first name only when it fits one person", function()
  local kev = { { name = "Kev", known = false } }
  same(#LC.Compare.match(kev, { { name = "Kev Ironfoot" } }).here, 1)
  same(#LC.Compare.match(kev, { { name = "Kev Ironfoot" }, { name = "Kev Stone" } }).here, 0)
  -- Someone with a full name is never taken for somebody else.
  local full = { { name = "Kev Ironfoot", known = true } }
  same(#LC.Compare.match(full, { { name = "Kev Stone" } }).here, 0)
end)

test("treats a stand-in as the person they stand in for", function()
  local people = { { name = "Moro Dawnhoof", known = true } }
  local match = LC.Compare.match(people, { { name = "Alt Name" } }, { ["alt name"] = "moro dawnhoof" })
  same(#match.here, 1)
  same(#match.extra, 0)
end)

test("sorts any raid without undoing its own moves", function()
  math.randomseed(7)
  for _ = 1, 300 do
    local members, spots = {}, {}
    for g = 1, 8 do for _ = 1, 5 do spots[#spots + 1] = g end end
    local function shuffle(t)
      for i = #t, 2, -1 do
        local j = math.random(i)
        t[i], t[j] = t[j], t[i]
      end
    end
    local n = math.random(40)
    shuffle(spots)
    for i = 1, n do members[i] = { index = i, group = spots[i] } end
    shuffle(spots)
    for i = 1, n do if math.random() < 0.85 then members[i].want = spots[i] end end
    local steps, step = 0, LC.Groups.next(members)
    while step do
      steps = steps + 1
      assert(steps <= n, "too many steps")
      local m = members[step.index]
      if step.with then
        local o = members[step.with]
        m.group, o.group = o.group, m.group
      else
        m.group = step.group
      end
      local size = 0
      for _, x in ipairs(members) do if x.group == m.group then size = size + 1 end end
      assert(size <= 5, "a group is too full")
      step = LC.Groups.next(members)
    end
    for _, m in ipairs(members) do assert(not m.want or m.want == m.group, "someone is misplaced") end
  end
end)

test("pastes, invites a raid of 20 and sorts it", function()
  local people = crowd(20)
  local w = World.new("Anna Tester", people)
  w.command("")
  w.paste(nightOf(people))
  assert(w.shows("1 of 20 here, 19 missing"))
  has(w.rows(), "Tnna: missing")
  w.button("Invite"):Click()
  w.pass(60)
  same(#w.people, 20)
  same(#w.invited, 19)
  same(w.raid, true)
  w.pass(2)
  assert(w.shows("20 of 20 here, 0 missing"))
  assert(not w.rows():find("missing"), "nobody should be missing")
  has(w.LC.Actions.notice, "Check the loot method")

  -- Mix the groups up, with a guest in the way.
  w.leave("Tnna Tester")
  w.join("Pug One")
  for i, p in ipairs(w.people) do p.group = (i - 1) % 4 + 1 end
  w.fire("GROUP_ROSTER_UPDATE")
  w.pass(2)
  has(w.rows(), "Not on the roster (1)")
  has(w.rows(), "Bnna: move to 1")
  w.button("Sort groups"):Click()
  w.pass(60)
  for i = 1, 19 do same(w.groupOf(people[i]), math.ceil(i / 5)) end
  same(#w.people, 20)
  has(w.LC.Actions.notice, "Everyone is in their group")
end)

test("invites again only those who are still missing, and says why they are", function()
  local people = crowd(8)
  local w = World.new("Anna Tester", { people[2], people[3], people[4], people[5], people[6] })
  w.declines[people[3]] = true
  w.command("")
  w.paste(nightOf(people))
  w.button("Invite"):Click()
  w.pass(20)
  assert(w.shows("5 of 8 here, 3 missing"))
  has(w.rows(), "Cnna: declined")
  has(w.rows(), "Hnna: not online")
  w.declines, w.invited = {}, {}
  w.button("Invite"):Click()
  w.pass(20)
  table.sort(w.invited)
  same(table.concat(w.invited, ", "), "Cnna Tester, Gnna Tester, Hnna Tester")
end)

test("waits for the first person before inviting more than a party holds", function()
  local people = crowd(12)
  local w = World.new("Anna Tester", people)
  for _, name in ipairs(people) do w.declines[name] = nil end
  w.online = {}
  w.env.C_PartyInfo.InviteUnit = function(name) table.insert(w.invited, name) end
  w.command("")
  w.paste(nightOf(people))
  w.button("Invite"):Click()
  w.pass(30)
  same(#w.invited, 4)
  w.pass(120)
  has(w.LC.Actions.notice, "Nobody has joined yet")
end)

test("leaves inviting and sorting to the leader", function()
  local people = crowd(6)
  local w = World.new("Anna Tester", people)
  w.join("Boss Person")
  w.leader = "Boss Person"
  w.command("")
  w.paste(nightOf(people))
  w.button("Invite"):Click()
  has(w.LC.Actions.notice, "Only the group leader")
  w.raid = true
  w.button("Sort groups"):Click()
  has(w.LC.Actions.notice, "Only the raid leader")
  same(#w.invited + w.moves, 0)
end)

test("never moves anyone during a fight, and stops when one starts", function()
  local people = crowd(12)
  local w = World.new("Anna Tester", people)
  w.raid = true
  for i = 2, 12 do w.join(people[i]) end
  for i, p in ipairs(w.people) do p.group = (i - 1) % 3 + 1 end
  w.command("")
  w.paste(nightOf(people))
  w.combat = true
  w.button("Sort groups"):Click()
  has(w.LC.Actions.notice, "blocks moves during a fight")
  w.combat = false
  w.button("Sort groups"):Click()
  w.pass(0.4)
  w.combat = true
  local before = w.moves
  w.pass(10)
  same(w.moves, before)
  has(w.LC.Actions.notice, "A fight started")
end)

test("gives up on a move the game refuses", function()
  local w = World.new("Anna Tester")
  w.raid, w.stuck = true, true
  w.people[1].group = 3
  w.command("")
  w.paste(nightOf({ "Anna Tester" }))
  w.button("Sort groups"):Click()
  w.pass(30)
  same(w.moves, 3)
  has(w.LC.Actions.notice, "did not move Anna Tester")
end)

test("keeps the last lists while the game hides names", function()
  local w = World.new("Anna Tester")
  w.command("")
  w.paste(nightOf(crowd(6)))
  local before = w.rows()
  w.hidden = true
  w.LC.Window.refresh()
  same(w.rows(), before)
end)

test("keeps the good night, the chosen raid and stand-ins", function()
  local w = World.new("Alt Name")
  w.command("")
  w.paste(SAMPLE)
  same(w.LC.Night.raid(), nil)
  w.button("Raid 1"):Click()
  assert(w.shows("0 of 3 here, 3 missing"))
  has(w.rows(), "Group 1\nMoro: missing")
  same(#w.row("Moro").tip, 3)
  same(w.row("Moro").tip[3], "Click to invite.")
  has(w.rows(), "Kev: no game name")
  -- Only people with an in-game name count.
  same(w.button("Invite").text, "Invite 2")
  has(w.rows(), "Bench (1)")
  w.row("Alt Name"):Click()
  has(w.rows(), "Who is Alt Name?: click the missing person")
  w.row("Moro"):Click()
  has(w.rows(), "Alt: stand-in")
  same(w.row("Alt").tip[3], "Here as Moro Dawnhoof. Click to undo.")

  w.paste("LASTCALL;1\nnight;x")
  has(w.LC.Actions.notice, "Part of the text is missing")
  same(w.LC.Night.current().id, "n-123")
  for _, x in ipairs(w.widgets) do if x.kind == "EditBox" then x:SetText(SAMPLE) end end
  w.button("Read night"):Click()
  same(w.LC.Night.raid().number, 1)
  has(w.rows(), "Alt: stand-in")
  w.row("Alt"):Click()
  has(w.rows(), "Moro: missing")
  w.paste(nightOf({ "Moro Dawnhoof" }, "n-2"))
  assert(w.shows("0 of 1 here, 1 missing"))
end)

test("lets the leader make someone else the Master Looter", function()
  local w = World.new("Anna Tester")
  w.command("ml Bo Second")
  has(w.LC.Actions.notice, "needs a group")
  w.join("Bo Second")
  w.command("ml bo second")
  w.pass(1)
  same(w.looter, "Bo Second")
  same(select(2, w.LC.Game.masterLooter()), "Bo Second")
  has(w.LC.Actions.notice, "Bo Second is the Master Looter")
  w.command("ml Nobody Here")
  has(w.LC.Actions.notice, "is not in the group")

  w.raid = true
  w.paste(nightOf({ "Anna Tester", "Bo Second" }))
  w.button("Looter: Bo"):Click()
  has(w.rows(), "Who is the Master Looter?")
  w.row("Anna Tester"):Click()
  w.pass(1)
  same(w.looter, "Anna Tester")
  w.button("Looter: Anna")

  w.stuck = true
  w.command("ml Bo Second")
  w.pass(5)
  has(w.LC.Actions.notice, "The game did not make Bo Second")
  w.leader = "Bo Second"
  w.command("ml Bo Second")
  has(w.LC.Actions.notice, "Only the group leader")
end)

-- Four people: a damage dealer, a healer, a tank and one more damage dealer, all here. Plus a pug.
local function roleWorld()
  local people = { "Anna Tester", "Bo Second", "Cy Third", "Di Fourth" }
  local w = World.new(people[1])
  for i = 2, #people do w.join(people[i]) end
  w.raid = true
  w.join("Pug One")
  w.command("")
  local text = nightOf(people):gsub("Bo Second;Mage;Fire;ranged", "Bo Second;Priest;Holy;healer")
    :gsub("Cy Third;Mage;Fire;ranged", "Cy Third;Warrior;Protection;tank")
  w.paste(text)
  w.pass(1)
  return w, text
end

test("sets planned roles, tanks first, only when asked, and leaves pugs alone", function()
  local w = roleWorld()
  w.fire("GROUP_ROSTER_UPDATE")
  w.pass(30)
  same(#w.roles, 0)
  w.people[5].role = "HEALER"
  w.button("Set roles"):Click()
  w.pass(10)
  same(table.concat(w.roles, ", "), "Cy Third TANK, Bo Second HEALER")
  same(w.roleOf("Pug One"), "HEALER")
  has(w.LC.Actions.notice, "Set 2 roles.")
  has(w.rows(), "Cy: tank")
  w.button("Set roles"):Click()
  has(w.LC.Actions.notice, "Everyone already has their role.")
  same(#w.roles, 2)
end)

test("keeps roles that someone changed after Set roles", function()
  local w, text = roleWorld()
  w.button("Set roles"):Click()
  w.pass(10)
  -- Anna already had the planned role when the button was pressed, and that counts as set too.
  w.people[1].role, w.people[3].role = "TANK", "DAMAGER"
  w.paste(text)
  w.button("Set roles"):Click()
  w.pass(10)
  same(#w.roles, 2)
  same(w.roleOf("Anna Tester") .. w.roleOf("Cy Third"), "TANKDAMAGER")
  has(w.LC.Actions.notice, "left alone: Cy, Anna.")

  -- Someone who left and came back lost their role, which nobody chose.
  w.leave("Cy Third")
  w.pass(1)
  w.join("Cy Third")
  w.pass(1)
  w.button("Set roles"):Click()
  w.pass(10)
  same(w.roleOf("Cy Third"), "TANK")
  same(w.roleOf("Anna Tester"), "TANK")
  -- A changed plan is followed.
  w.paste((text:gsub("Di Fourth;Mage;Fire;ranged", "Di Fourth;Priest;Holy;healer")))
  w.button("Set roles"):Click()
  w.pass(10)
  same(w.roleOf("Di Fourth"), "HEALER")
end)

test("lets the leader or an assistant pick a role for one person", function()
  local w = roleWorld()
  w.leader, w.assistant = "Bo Second", true
  w.LC.Window.refresh()
  w.row("Cy"):Click()
  has(w.rows(), "Which role for Cy Third?")
  has(w.rows(), "Tank: planned")
  has(w.rows(), "Damage: now")
  w.row("Healer"):Click()
  w.pass(5)
  same(table.concat(w.roles, ", "), "Cy Third HEALER")
  w.button("Set roles"):Click()
  w.pass(10)
  same(w.roleOf("Cy Third"), "HEALER")
  -- Picking the planned role goes back to the plan.
  w.row("Cy"):Click()
  w.row("Tank"):Click()
  w.pass(5)
  same(w.roleOf("Cy Third"), "TANK")
  same(w.LC.Night.pickedRole("Cy Third"), nil)

  w.button("Role"):Click()
  w.row("Tank"):Click()
  w.pass(5)
  same(w.roleOf("Pug One"), "TANK")

  w.assistant = false
  w.LC.Window.refresh()
  same(w.row("Cy").onClick, nil)
  w.button("Set roles"):Click()
  has(w.LC.Actions.notice, "Only the leader or an assistant")
end)

test("sets no roles during a fight, and stops when one starts", function()
  local w = roleWorld()
  w.combat = true
  w.button("Set roles"):Click()
  has(w.LC.Actions.notice, "blocks roles during a fight")
  w.LC.Actions.pickRole("Bo Second", "TANK")
  same(w.LC.Night.pickedRole("Bo Second"), nil)
  w.combat = false
  w.pass(30)
  same(#w.roles, 0)
  w.button("Set roles"):Click()
  w.combat = true
  w.pass(10)
  same(#w.roles, 1)
  has(w.LC.Actions.notice, "A fight started")
end)

test("names the people whose role the game refuses, and goes on with the rest", function()
  local w = roleWorld()
  w.refuses["Cy Third"] = true
  w.button("Set roles"):Click()
  w.pass(20)
  same(w.roleOf("Bo Second"), "HEALER")
  has(w.LC.Actions.notice, "Set 1 role. The game refused Cy.")
  -- The leader then made somebody else of them by hand.
  w.people[3].role, w.refuses = "HEALER", {}
  w.button("Set roles"):Click()
  w.pass(10)
  same(w.roleOf("Cy Third"), "HEALER")
  -- A refused pick is forgotten.
  w.refuses["Di Fourth"] = true
  w.row("Di"):Click()
  w.row("Tank"):Click()
  w.pass(20)
  has(w.LC.Actions.notice, "The game refused Di.")
  same(w.LC.Night.pickedRole("Di Fourth"), nil)
end)

test("sets roles in a party, and for a stand-in, who can still be undone", function()
  local w = World.new("Alt Name")
  w.join("Sela Ashwind")
  w.command("")
  w.paste(SAMPLE)
  w.button("Raid 1"):Click()
  w.row("Alt Name"):Click()
  w.row("Moro"):Click()
  w.button("Set roles"):Click()
  w.pass(10)
  same(table.concat(w.roles, ", "), "Alt Name TANK, Sela Ashwind HEALER")
  w.row("Alt"):Click()
  w.row("Undo the stand-in"):Click()
  has(w.rows(), "Moro: missing")
end)

test("answers !ml once, whoever asks and however many copies there are", function()
  local w = World.new("Dana Reed")
  w.join("Anna Tester")
  w.raid = true
  w.fire("CHAT_MSG_RAID", " !ML ")
  w.fire("CHAT_MSG_RAID", "!ml")
  w.pass(1)
  same(table.concat(w.said, "\n"), "RAID: Master Looter: nobody, it is off")
  w.looter = "Anna Tester"
  w.fire("CHAT_MSG_RAID_LEADER", "!ml")
  w.pass(5)
  same(#w.said, 1)
  w.pass(10)
  w.fire("CHAT_MSG_RAID", "who has !ml")
  w.pass(5)
  same(#w.said, 1)
  w.fire("CHAT_MSG_RAID_LEADER", "!ml")
  w.pass(1)
  same(w.said[2], "RAID: Master Looter: Anna Tester")
  w.pass(20)

  -- Not the leader: another copy may answer first, and answers only if none does.
  w.leader = "Anna Tester"
  w.fire("CHAT_MSG_RAID", "!ml")
  w.pass(0.5)
  same(#w.said, 2)
  w.fire("CHAT_MSG_RAID", "Master Looter: Anna Tester")
  w.pass(20)
  same(#w.said, 2)
  w.fire("CHAT_MSG_RAID", "!ml")
  w.pass(20)
  same(#w.said, 3)
end)

test("stays silent on !ml while the game blocks chat, also afterwards", function()
  local w = World.new("Dana Reed")
  w.join("Anna Tester")
  w.locked = true
  w.fire("CHAT_MSG_PARTY", "!ml")
  w.pass(5)
  w.locked = false
  w.pass(20)
  same(#w.said, 0)
  w.hidden = true
  w.fire("CHAT_MSG_PARTY", "!ml")
  w.hidden = false
  w.pass(20)
  same(#w.said, 0)
  w.fire("CHAT_MSG_PARTY", "!ml")
  w.pass(5)
  same(w.said[1], "PARTY: Master Looter: nobody, it is off")
end)

test("shows boss jobs and posts one boss to raid chat", function()
  local w = World.new("Moro Dawnhoof")
  w.command("")
  w.paste(SAMPLE)
  w.button("Raid 1"):Click()
  w.raid = true
  w.join("Kev Stoneward")
  w.pass(1)
  w.button("Boss jobs"):Click()
  same(w.rows(), "Interrupt Shriek: on Skull\n1. Kev Stoneward\n2. open\n"
    .. "3. Sela Ashwind: not in the group\nCall your turn")

  w.button("Post these jobs to raid chat"):Click()
  w.pass(5)
  same(table.concat(w.said, "\n"), "RAID: Jobs for Kathris:\nRAID: {skull} Interrupt Shriek: "
    .. "1. Kev Stoneward, 2. open, 3. Sela Ashwind (not here). Call your turn")

  w.locked, w.said = true, {}
  w.button("Whole raid"):Click()
  same(w.rows(), "Pull trash\nMoro Dawnhoof")
  w.button("Post these jobs to raid chat"):Click()
  has(w.LC.Actions.notice, "does not let addons post here")
  same(w.LC.Window.copy.box:GetText(), "Jobs for the whole raid:\nPull trash: Moro Dawnhoof")
  w.button("Raid"):Click()
  has(w.rows(), "Sela: missing")
  w.paste(nightOf({ "Moro Dawnhoof" }, "n-3"))
  w.button("Boss jobs"):Click()
  has(w.rows(), "No boss jobs yet")
end)

test("cuts long jobs into messages the game accepts", function()
  local words = LC.Jobs.wrap(("abcdefghi "):rep(60) .. "end")
  same(#words, 3)
  same(table.concat(words, " "), ("abcdefghi "):rep(60) .. "end")
  local accents = LC.Jobs.wrap("a" .. ("é"):rep(300))
  same(table.concat(accents), "a" .. ("é"):rep(300))
  for _, line in ipairs(accents) do
    assert(#line <= 255 and not line:match("^[\128-\191]"), "cut inside a letter")
  end
end)

test("runs the checks", function()
  local w = World.new("Anna Tester")
  w.command("check")
  has(w.printed, "ok: game version 16002")
  has(w.printed, "FAILED: GiveMasterLoot is missing")
  has(w.printed, "1 of 1 names have a last name now")
  w.fire("CHAT_MSG_SYSTEM", "Moro Dawnhoof rolls 57 (1-99)")
  has(w.printed, "ok: addons may use chat now")
  local function results() return table.concat(w.env.LastCallRaidsDB.check, "\n") end
  has(results(), "ok: read a roll by Moro Dawnhoof: 57 (1 to 99) outside")
  w.combat = true
  w.fire("PLAYER_REGEN_DISABLED")
  w.pass(3)
  has(results(), "names have a last name during a normal fight outside")
  w.combat, w.raid = false, true
  w.join("Bo Second")
  w.people[2].group = 2
  w.command("check groups")
  w.pass(15)
  has(w.printed, "ok: move to a group")
  has(w.printed, "ok: swap two people")
  has(w.printed, "ok: two moves in a row")
  has(w.printed, "ok: make someone else the Master Looter")
  has(w.printed, "ok: take Master Looter back")
  has(results(), "ok: two moves in a row")
  w.command("check copy")
  w.command("help")
  has(w.printed, "/lc opens the window")
end)

test("keeps checking by itself during a raid", function()
  local w = World.new("Anna Tester")
  local function results() return table.concat(w.env.LastCallRaidsDB.check, "\n") end
  w.fire("ENCOUNTER_END")
  same(w.env.LastCallRaidsDB.check, nil)
  w.command("check")
  w.printed = ""
  w.join("Bo Second")
  w.raid, w.locked = true, true
  w.fire("ENCOUNTER_START", 1, "Kathris")
  w.pass(6)
  has(results(), "FAILED: addons may use chat during Kathris")
  has(results(), "FAILED: the game refused an addon message during Kathris (the game blocks")
  w.locked = false
  w.fire("ENCOUNTER_END", 1, "Kathris")
  w.pass(5)
  has(results(), "ok: addons may use chat right after Kathris")
  local ping = w.sent[#w.sent]:match("ping;(%d+)$")
  w.fire("CHAT_MSG_ADDON", "LastCallRaids", "pong;" .. ping, "RAID", "Bo Second")
  w.pass(4)
  has(results(), "ok: 1 other copies of the addon answered after Kathris")

  w.bags, w.tip = { "|h[Old Boot]|h" }, "You may trade this item for the next 1 hour."
  w.fire("LOOT_CLOSED")
  w.pass(3)
  has(results(), "can still be traded")
  for _ = 1, 9 do w.fire("CHAT_MSG_SYSTEM", "Bo Second rolls 5 (1-100)") end
  same(select(2, results():gsub("a roll by", "")), 3)
  w.fire("ADDON_ACTION_BLOCKED", "LastCallRaids", "UseContainerItem()")
  has(results(), "FAILED: the game blocked UseContainerItem()")
  same(w.printed, "")
  w.command("check stop")
  local before = results()
  w.fire("ENCOUNTER_START", 2, "Nythus")
  w.pass(6)
  same(results(), before)
end)

test("ignores battlegrounds, and saves a problem at most three times elsewhere", function()
  local w = World.new("Anna Tester")
  w.command("check")
  w.instance, w.hidden, w.printed = "pvp", true, ""
  for _ = 1, 9 do w.fire("CHAT_MSG_SYSTEM", "Bo Second has joined the instance group.") end
  local function hidden()
    return select(2, table.concat(w.env.LastCallRaidsDB.check, "\n"):gsub("system messages are hidden", ""))
  end
  same(hidden(), 0)
  w.instance = "raid"
  for _ = 1, 9 do w.fire("CHAT_MSG_SYSTEM", "Bo Second has joined the raid group.") end
  same(hidden(), 3)
  same(w.printed, "")
end)

test("answers another copy, and fills a trade only when asked", function()
  local w = World.new("Anna Tester")
  w.join("Bo Second")
  w.fire("CHAT_MSG_ADDON", "LastCallRaids", "ping;12", "PARTY", "Bo Second")
  same(w.sent[1], "PARTY: pong;12")
  w.bags, w.trading = { "|h[Ruby]|h", "|h[Old Boot]|h" }, true
  w.fire("TRADE_SHOW")
  w.pass(2)
  same(#w.trade, 0)
  w.fire("TRADE_CLOSED")
  w.command("check trade old boot")
  w.fire("TRADE_SHOW")
  w.pass(2)
  same(w.trade[1], "|h[Old Boot]|h")
  has(w.printed, "ok: put an item in the trade window")
  w.command("check trade ruby")
  w.fire("TRADE_SHOW")
  w.trading = false
  w.fire("TRADE_CLOSED")
  w.pass(2)
  same(#w.trade, 1)
end)

print(("%d passed, %d failed"):format(passed, failed))
os.exit(failed == 0 and 0 or 1)
