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

test("clears the pasted night", function()
  local w = World.new("Anna Tester")
  w.command("")
  w.button("Paste night"):Click()
  same(pcall(w.button, "Clear night"), false)
  w.button("Read night"):Click()
  w.paste(nightOf({ "Anna Tester", "Bo Second" }))
  w.button("Invite"):Click()
  w.button("Paste night"):Click()
  w.button("Clear night"):Click()
  same(w.LC.Night.current(), nil)
  same(w.LC.Night.raid(), nil)
  same(w.LC.Actions.busy(), false)
  same(w.LC.Actions.notice, "Night cleared.")
  assert(w.shows("No raid night yet. Select Paste night."))
  same(pcall(w.button, "Read night"), false)
  same(pcall(w.button, "Invite"), false)
  same(pcall(w.button, "Clear night"), false)
  w.pass(60)
  w.paste(nightOf({ "Anna Tester" }))
  assert(w.shows("1 of 1 here, 0 missing"))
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
  w.env.GiveMasterLoot = nil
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

  w.bags, w.tip = { "|h[Old Boot]|h" }, "You may trade this item with players that were also "
    .. "eligible to loot this item for the next 1 |4hour:hrs; (including time offline)."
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
  w.bags, w.trading = { "|h[Ruby]|h", "|h[Old Boot]|h" }, "Kev Stoneward"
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

-- Loot

local function item(id, name)
  return ("|Hitem:%d::|h[%s]|h"):format(id, name)
end
local BLADE, ROBE, HELM = item(278932, "Example Blade"), item(278992, "Example Robe"), item(5, "Plain Helm")
local TRADEABLE = "You may trade this item with players that were also eligible to loot this item for "
  .. "the next 1 |4hour:hrs; 50 min (including time offline)."

local function everyone(...)
  local list = {}
  for i, name in ipairs({ ... }) do list[i] = { name = name } end
  return list
end

test("lists the people in the raid who reserved an item", function()
  local reserves = {
    { item = 1, name = "Moro Dawnhoof" }, { item = 1, name = "Élan Brightmane" }, { item = 1, name = "Kev" },
    { item = 1, name = "Moro Dawnhoof" }, { item = 2, name = "Sela Ashwind" },
  }
  local members = everyone("Kev Stoneward", "élan brightmane", "Sela Ashwind", "Alt Name")
  same(names(LC.LootRules.reservers(reserves, 1, members)), "Kev Stoneward, élan brightmane")
  same(names(LC.LootRules.reservers(reserves, 1, members, { ["alt name"] = "moro dawnhoof" })),
    "Alt Name, Kev Stoneward, élan brightmane")
  same(#LC.LootRules.reservers(reserves, 3, members), 0)
end)

test("puts main spec before off-spec and counts only good first rolls", function()
  local members = everyone("Anna Tester", "Bo Second", "Cy Third", "Di Fourth")
  local function roll(name, n, high, low)
    return { name = name, roll = n, low = low or 1, high = high or 100 }
  end
  local rolls = {
    roll("Anna Tester", 99, 99), roll("Bo Second", 12), roll("Bo Second", 90), roll("Cy Third", 50, 50),
    roll("Cy Third", 40), roll("Pug Gone", 100), roll("Di Fourth", 100, 100, 99),
  }
  local good, ignored = LC.LootRules.order(rolls, members)
  same(names(good), "Anna Tester, Bo Second, Cy Third")
  same(good[1].name .. good[2].name .. good[3].name, "Cy ThirdBo SecondAnna Tester")
  same(good[3].off, true)
  same(LC.LootRules.tied(good), nil)
  local why = {}
  for i, r in ipairs(ignored) do why[i] = r.name .. ": " .. r.why end
  same(table.concat(why, ", "), "Bo Second: rolled again, Cy Third: rolled 1 to 50, "
    .. "Pug Gone: not in the raid, Di Fourth: rolled 99 to 100")

  good, ignored = LC.LootRules.order(
    { roll("Anna Tester", 7), roll("Bo Second", 7), roll("Cy Third", 9) },
    members, { "Anna Tester", "Bo Second" })
  same(ignored[1].why, "may not roll")
  same(table.concat(LC.LootRules.tied(good), ", "), "Anna Tester, Bo Second")
end)

test("writes the loot text that the planner's sample shows", function()
  local text = LC.LootText.write({
    { id = "k3f9a1-1", time = 1799201100, item = 278932, name = "Example; Blade",
      winner = "Moro Dawnhoof" },
    { id = "k3f9a1-2", time = 1799201160, item = 278992, name = "Example Robe", winner = "*disenchanted" },
    {
      id = "k3f9a1-3", time = 1799201200, item = 5, name = "Plain Helm", winner = "Kev Stone",
      undone = true,
    },
  }, "n-123", 1, { { time = 1799201000, boss = "Example; Boss", names = { "Dana Reed", "Moro Dawnhoof" } } })
  local sample = assert(io.open("../shared/tests/loot-sample.txt"))
  same(text .. "\n", sample:read("*a"))
  sample:close()
  has(LC.LootText.write({}), "for;;\n")
end)

-- Dana is the Master Looter of Raid 1, where Moro and Tarn reserved the blade and Tarn is in the other raid.
local function lootWorld()
  local w = World.new("Dana Reed")
  w.raid, w.looter = true, "Dana Reed"
  w.join("Moro Dawnhoof")
  w.join("Sela Ashwind")
  w.command("")
  w.paste(SAMPLE)
  w.button("Raid 1"):Click()
  w.pass(1)
  -- Most tests hand items out from the body. Keeping them all has its own tests.
  w.LC.AutoLoot.setKeepsAll(false)
  return w
end

test("opens at a body, suggests the only reserver, and records an award the game confirms", function()
  local w = lootWorld()
  w.open(nil, BLADE, HELM)
  has(w.rows(), "On this body (2)")
  has(w.rows(), BLADE .. ": SR: Moro")
  has(w.rows(), HELM .. ": MS > OS")
  w.row(BLADE):Click()
  has(w.rows(), "Moro Dawnhoof: the only one")
  w.button("Award"):Click()
  same(#w.LC.Loot.awards(), 0)
  w.pass(1)
  same(w.given[1], "Moro Dawnhoof Example Blade")
  local award = w.LC.Loot.awards()[1]
  same(award.winner .. award.item .. award.night .. award.raid, "Moro Dawnhoof278932n-1231")
  has(w.said[1], "RAID: Moro Dawnhoof gets")
  has(w.rows(), "Handed out (1)")
  -- Nothing waits for a trade, because the body gave it.
  same(#w.LC.Loot.toTrade(), 0)

  w.button("Undo"):Click()
  w.button("Copy loot"):Click()
  has(w.LC.Window.copy.box:GetText(), "for;n-123;1\nundone;" .. award.id .. "\nend;3")
end)

test("rolls an item out, reads the rolls and lets tied people roll again", function()
  local w = lootWorld()
  w.open(HELM)
  w.row(HELM):Click()
  has(w.rows(), "MS > OS: /roll is main spec")
  w.locked = true
  w.button("Start roll"):Click()
  w.roll("Sela Ashwind", 100)
  w.pass(3)
  same(#w.said, 0)
  has(w.LC.Actions.notice, "Waiting until the game allows chat")
  w.locked = false
  w.pass(1)
  has(w.said[1], "/roll 99 for off-spec. 20 seconds.")
  w.roll("Sela Ashwind", 98, 99)
  w.roll("Moro Dawnhoof", 31)
  w.roll("Dana Reed", 31)
  w.roll("Moro Dawnhoof", 90)
  w.pass(1)
  has(w.rows(), "Rolls (3)\nMoro Dawnhoof: MS 31, tie\nDana Reed: MS 31, tie\nSela Ashwind: OS 98")
  has(w.rows(), "Moro Dawnhoof: 90, rolled again")
  w.pass(20)
  same(w.said[2], "RAID: 5 seconds left.")
  same(w.said[3], "RAID: Rolls are closed.")
  w.roll("Sela Ashwind", 99)
  w.button("Reroll the tie"):Click()
  has(w.said[4], "only Moro Dawnhoof, Dana Reed.")
  w.roll("Sela Ashwind", 99)
  w.roll("Dana Reed", 60)
  w.button("Stop roll"):Click()
  same(w.said[5], "RAID: Rolls are closed.")
  has(w.rows(), "Dana Reed: MS 60")
  has(w.rows(), "Sela Ashwind: 99, may not roll")
  same(#w.LC.Loot.awards(), 0)
  w.button("Award"):Click()
  w.pass(1)
  same(w.given[1], "Dana Reed Plain Helm")
  same(w.LC.Loot.awards()[1].roll, 60)
end)

test("shows its version on every page", function()
  local w = lootWorld()
  local version = w.LC.Game.version()
  assert(version:match("^v%d+%.%d+%.%d+$"), version)
  for _, name in ipairs({ "Raid", "Loot", "Boss jobs" }) do
    w.button(name):Click()
    assert(w.shows(version), "no version on " .. name)
  end
end)

test("says why the game refuses to hand an item out, and records nothing", function()
  local w = lootWorld()
  local why = "Player has too many of that item already"
  w.open(BLADE)
  w.refusal = why
  w.row(BLADE):Click()
  w.button("Award"):Click()
  w.pass(1)
  has(w.LC.Actions.notice, why)
  same(#w.LC.Loot.awards(), 0)
  w.printed = ""
  w.LC.Check.run("give Moro Dawnhoof")
  w.pass(1)
  has(w.printed, "FAILED: give")
  has(w.printed, why)
  -- Another red error in the meantime is not the reason.
  w.refusal, w.stuck = nil, true
  w.button("Award"):Click()
  w.fire("UI_ERROR_MESSAGE", 0, "Not enough rage")
  w.pass(5)
  has(w.LC.Actions.notice, "did not confirm")
  w.stuck = false
  w.button("Award"):Click()
  w.pass(1)
  same(#w.LC.Loot.awards(), 1)
end)

test("records nothing when the game does not hand it out", function()
  local w = lootWorld()
  w.open(BLADE)
  w.far = "Moro Dawnhoof"
  w.row(BLADE):Click()
  w.button("Award"):Click()
  has(w.LC.Actions.notice, "too far away")
  w.far, w.stuck = nil, true
  w.button("Award"):Click()
  w.pass(5)
  has(w.LC.Actions.notice, "did not confirm")
  same(#w.LC.Loot.awards(), 0)
  w.close()
  w.stuck = false
  w.button("Award"):Click()
  has(w.LC.Actions.notice, "not on an open body or in your bags")
  w.looter = "Moro Dawnhoof"
  w.button("Award"):Click()
  has(w.LC.Actions.notice, "Only the Master Looter")
end)

test("keeps a trade list, fills the window and marks what was traded", function()
  local w = lootWorld()
  w.bags, w.tip = { BLADE, BLADE, ROBE }, TRADEABLE
  w.fire("BAG_UPDATE")
  w.button("Loot"):Click()
  has(w.rows(), "In your bags (3)")
  has(w.rows(), ROBE .. ": 1 hour 50 min")
  for _ = 1, 2 do
    w.row(BLADE):Click()
    w.button("Award"):Click()
  end
  w.row(ROBE):Click()
  w.button("Disenchant"):Click()
  has(w.rows(), "To trade (2)\n" .. BLADE .. ": to Moro, 1 hour 50 min")
  has(w.rows(), ROBE .. ": disenchanted")
  assert(not w.rows():find("In your bags"), "everything has an owner")

  w.button("Trade"):Click()
  same(w.asked, "Moro Dawnhoof")
  -- Somebody else opens a trade first, and gets nothing.
  w.startTrade("Sela Ashwind")
  w.pass(3)
  same(#w.trade, 0)
  w.endTrade(false)
  -- A window that closes at once must not make the addon use the item.
  w.startTrade("Moro Dawnhoof")
  w.endTrade(false)
  w.pass(3)
  w.startTrade("Moro Dawnhoof")
  w.pass(3)
  same(#w.trade, 2)
  has(w.LC.Actions.notice, "Check the items for Moro Dawnhoof")
  w.endTrade(false)
  same(#w.LC.Loot.toTrade(), 2)
  w.startTrade("Moro Dawnhoof")
  w.pass(3)
  w.endTrade(true)
  w.pass(1)
  same(#w.LC.Loot.toTrade(), 0)
  same(#w.LC.Loot.awards(), 3)
  assert(not w.rows():find("To trade"), "nothing is left to trade")
end)

test("opens the trade after an award from the bags, unless it can't or may not", function()
  local w = lootWorld()
  w.tip, w.bags = TRADEABLE, { HELM, HELM, HELM, HELM, HELM }
  w.fire("BAG_UPDATE")
  local thing = { id = 5, name = "Plain Helm", link = HELM }
  local function award(name)
    w.asked = nil
    w.LC.Loot.award(thing, name)
    return w.asked
  end
  same(award("Sela Ashwind"), "Sela Ashwind")
  same(award("Dana Reed"), nil)
  w.startTrade("Sela Ashwind")
  same(award("Moro Dawnhoof"), nil)
  w.endTrade(false)
  w.combat = true
  same(award("Moro Dawnhoof"), nil)
  w.combat = false
  w.LC.Trade.setOpensItself(false)
  same(award("Moro Dawnhoof"), nil)
  same(#w.LC.Loot.toTrade(), 4)
end)

test("puts at most six items in a trade, and none when that is off", function()
  local w = lootWorld()
  w.tip = TRADEABLE
  for i = 1, 8 do w.bags[i] = HELM end
  w.fire("BAG_UPDATE")
  local thing = { id = 5, name = "Plain Helm", link = HELM }
  for _ = 1, 8 do w.LC.Loot.award(thing, "Sela Ashwind") end
  w.LC.Trade.setFills(false)
  w.startTrade("Sela Ashwind")
  w.pass(5)
  same(#w.trade, 0)
  w.endTrade(false)
  w.LC.Trade.setFills(true)
  w.startTrade("Sela Ashwind")
  w.pass(5)
  same(#w.trade, 6)
  w.endTrade(true)
  same(#w.LC.Loot.toTrade(), 2)
  w.stuck = true
  w.startTrade("Sela Ashwind")
  w.pass(5)
  has(w.LC.Actions.notice, "Add the rest yourself")
end)

test("practises without posting or recording, and stays closed when told to", function()
  local w = lootWorld()
  w.command("loot test")
  w.pass(5)
  w.roll("Dana Reed", 100)
  has(w.rows(), "Rolls (3)")
  w.button("Award"):Click()
  has(w.LC.Actions.notice, "Nothing was recorded")
  same(#w.said + #w.LC.Loot.awards(), 0)

  w.button("Raid"):Click()
  w.LC.Loot.setOpensItself(false)
  w.open(BLADE)
  w.pass(1)
  assert(not w.rows():find("On this body"), "the page opened by itself")
  -- Someone who is not the Master Looter only sees the list.
  w.looter = "Sela Ashwind"
  w.LC.Loot.setOpensItself(true)
  w.open(BLADE)
  w.button("Loot"):Click()
  has(w.rows(), "Only the Master Looter can hand out loot.")
  assert(not w.rows():find("On this body"), "only the Master Looter hands out")
  w.button("Settings"):Click()
  has(w.rows(), "The Master Looter has two more settings here.")
  assert(not w.rows():find("Keep all loot"), "a Master Looter setting")
  w.row("Open the trade after Award"):Click()
  same(w.LC.Trade.opensItself(), false)
  w.button("Back to loot"):Click()
  has(w.rows(), "Only the Master Looter")
  -- The Loot tab always opens on the loot, not where the settings were left.
  w.button("Settings"):Click()
  w.button("Raid"):Click()
  w.button("Loot"):Click()
  w.button("Settings")
end)

test("lists looted items that never bind, but not the looter's own things", function()
  local w = lootWorld()
  w.open(ROBE)
  w.close()
  w.bags = { ROBE, HELM }
  w.fire("BAG_UPDATE")
  w.button("Loot"):Click()
  has(w.rows(), "In your bags (1)")
  has(w.rows(), ROBE)
  w.LC.Loot.award(w.LC.Loot.freeBagItems()[1], "Sela Ashwind")
  has(w.rows(), "to Sela, no time limit")
  w.bound = true
  w.LC.Loot.bagsChanged()
  same(#w.LC.Loot.bagItems(), 0)
end)

test("keeps all loot by default, until it is turned off or someone is chosen", function()
  local w = World.new("Dana Reed")
  local Auto = w.LC.AutoLoot
  same(Auto.keepsAll(), true)
  -- Choosing somebody for unreserved loot turns it off, and clearing that brings the default back.
  Auto.sendTo("Sela Ashwind")
  same(Auto.keepsAll(), false)
  Auto.sendTo(nil)
  same(Auto.keepsAll(), true)
  Auto.setKeepsAll(false)
  Auto.sendTo(nil)
  same(Auto.keepsAll(), false)
end)

test("says whether loot goes by soft reserve or by main spec over off-spec", function()
  local w = lootWorld()
  w.command("loot")
  assert(w.shows("Soft reserve (SR) night"), "no heading")
  has(w.rows(), "Items nobody reserved are MS > OS.")
  local function paste(rule)
    w.button("Raid"):Click()
    w.paste((SAMPLE:gsub(";sr\n", rule .. "\n", 1)))
    w.button("Loot"):Click()
  end
  -- Text copied before 0.8.0 has no rule.
  paste("")
  assert(not w.rows():find("MS > OS"), "a rule from nowhere")
  paste(";sr")
  assert(w.shows("Soft reserve (SR) night"), "no SR heading")
  paste(";msos")
  assert(w.shows("MS > OS night"), "no MS > OS heading")
  has(w.rows(), "/roll is main spec, /roll 99 is off-spec.")
end)

test("keeps all loot for the end when that is on, and records nothing yet", function()
  local w = lootWorld()
  w.tip = TRADEABLE
  w.LC.AutoLoot.sendTo("Sela Ashwind")
  w.button("Loot"):Click()
  has(w.rows(), "Sending unreserved loot to Sela.")
  w.button("Settings"):Click()
  w.row("Keep all loot for the end"):Click()
  has(w.row("Keep all loot for the end").action.text, "On")
  same(w.LC.AutoLoot.person(), nil)
  w.button("Raid"):Click()
  w.open(BLADE, HELM)
  w.pass(3)
  w.close()
  same(table.concat(w.given, ", "), "Dana Reed Example Blade, Dana Reed Plain Helm")
  same(#w.LC.Loot.awards(), 0)
  assert(not w.rows():find("On this body"), "the page opened by itself")
  w.button("Loot"):Click()
  has(w.rows(), "In your bags (2)")
  has(w.rows(), BLADE .. ": 1 hour 50 min, SR: Moro")
  -- The game does not hand it over, such as with full bags.
  w.stuck, w.printed = true, ""
  w.open(ROBE)
  w.pass(5)
  has(w.printed, "Your bags may be full")
  -- Someone else is the Master Looter now.
  w.stuck, w.looter = false, "Sela Ashwind"
  w.open(ROBE)
  w.pass(5)
  same(#w.given, 2)
end)

-- Copies of the addon in one raid. Dana leads, Moro is the Master Looter, Sela and Tarn are assistants.
local OFFICERS = { "Dana Reed", "Moro Dawnhoof", "Sela Ashwind" }
local function copies()
  local all = {}
  for i, name in ipairs(OFFICERS) do
    local w = World.new(name)
    w.raid, w.looter, w.leader, w.assistant = true, "Moro Dawnhoof", "Dana Reed", "Sela Ashwind"
    for _, other in ipairs(OFFICERS) do if other ~= name then w.join(other) end end
    w.command("")
    w.paste(SAMPLE)
    w.button("Raid 1"):Click()
    w.LC.AutoLoot.setKeepsAll(false)
    w.radio = function(text)
      for _, to in ipairs(all) do
        if to ~= w and not to.gone then
          to.fire("CHAT_MSG_ADDON", "LCRLoot", text, "RAID", name .. "-Realm")
        end
      end
    end
    all[i] = w
  end
  function all.pass(seconds)
    for _ = 1, seconds * 2 do for _, w in ipairs(all) do w.pass(0.5) end end
  end
  all.pass(20)
  return all, unpack(all)
end
local function lootOf(w)
  local list = {}
  for i, a in ipairs(w.LC.Loot.awards()) do
    list[i] = a.winner .. " " .. a.item .. (a.undone and " undone" or "")
  end
  return table.concat(list, ", ")
end
local function giveOut(w, link, name)
  w.open(link)
  w.LC.Loot.award(w.LC.Loot.bodyItems()[1], name)
end

test("shares awards, also those someone missed, and also when the loot master is gone", function()
  local all, dana, moro, sela = copies()
  sela.gone = true
  giveOut(moro, BLADE, "Sela Ashwind")
  all.pass(3)
  giveOut(moro, HELM, "Dana Reed")
  all.pass(3)
  same(lootOf(dana), "Sela Ashwind 278932, Dana Reed 5")
  same(lootOf(sela), "")
  has(dana.rows() .. dana.LC.Loot.awards()[1].name, "Example Blade")
  -- Only the one who gave it out has it to trade, and only the Master Looter takes it back.
  same(#dana.LC.Loot.toTrade(), 0)
  dana.LC.Loot.undo(dana.LC.Loot.awards()[1].id)
  same(lootOf(dana), "Sela Ashwind 278932, Dana Reed 5")

  moro.LC.Loot.undo(moro.LC.Loot.awards()[1].id)
  all.pass(3)
  same(lootOf(dana), "Sela Ashwind 278932 undone, Dana Reed 5")
  moro.gone, sela.gone = true, false
  moro.radio = nil
  sela.fire("PLAYER_ENTERING_WORLD")
  all.pass(40)
  same(lootOf(sela), "Sela Ashwind 278932 undone, Dana Reed 5")
  sela.button("Loot"):Click()
  sela.button("Copy loot"):Click()
  dana.LC.Loot.copy()
  same(sela.LC.Window.copy.box:GetText(), (dana.LC.Window.copy.box:GetText():gsub("Plain Helm", "")))
end)

test("waits with sharing until a boss fight is over", function()
  local all, dana, moro = copies()
  moro.locked = true
  giveOut(moro, BLADE, "Sela Ashwind")
  all.pass(60)
  same(lootOf(dana), "")
  moro.locked = false
  all.pass(5)
  same(lootOf(dana), "Sela Ashwind 278932")
end)

test("sends missed loot once, however many copies hold it, and then goes quiet", function()
  local all, _, _, sela = copies()
  sela.gone = true
  for _ = 1, 3 do
    giveOut(all[2], BLADE, "Dana Reed")
    all.pass(3)
  end
  sela.gone = false
  local heard = 0
  for i = 1, 2 do
    local radio = all[i].radio
    all[i].radio = function(text)
      if text:find("^award") then heard = heard + 1 end
      radio(text)
    end
  end
  for _, w in ipairs(all) do if w.fire then w.fire("ENCOUNTER_END") end end
  all.pass(60)
  same(lootOf(sela), "Dana Reed 278932, Dana Reed 278932, Dana Reed 278932")
  assert(heard <= 5, "sent the same awards " .. heard .. " times")
  local before = heard
  all.pass(120)
  same(heard, before)
end)

test("ignores loot from raiders, broken messages and an award that was taken back earlier", function()
  local _, dana = copies()
  local function hear(text, from) dana.fire("CHAT_MSG_ADDON", "LCRLoot", text, "RAID", from) end
  hear("award;n-123;1;abc-1;1799201100;5;Dana Reed;0", "Kev Stone")
  dana.join("Kev Stone")
  hear("award;n-123;1;abc-1;1799201100;5;Dana Reed;0", "Kev Stone")
  for _, bad in ipairs({ "", "award", "award;;;;", "award;n-123;1;abc;x;5;;", "undone;n-123;1",
    "have;n-123;1", "news;n-123;1;x", "award;n-123;1;abc-1;1799201100;5" }) do
    hear(bad, "Moro Dawnhoof")
  end
  same(lootOf(dana), "")
  hear("undone;n-123;1;abc-1", "Moro Dawnhoof")
  hear("award;n-123;1;abc-1;1799201100;5;Dana Reed;0", "Moro Dawnhoof")
  same(lootOf(dana), "Dana Reed 5 undone")
end)

test("reminds people of loot that nobody copied, until someone did", function()
  local all, dana, moro, sela = copies()
  giveOut(moro, BLADE, "Dana Reed")
  all.pass(3)
  local function leave(w)
    w.raid, w.people = false, { w.people[1] }
    w.fire("GROUP_ROSTER_UPDATE")
    w.pass(20)
  end
  leave(dana)
  has(dana.printed, "/lc loot copy")
  -- Another night was pasted since, and the loot can still be copied.
  assert(dana.LC.Night.load(nightOf(crowd(5), "n-9")))
  dana.command("loot copy")
  has(dana.LC.Window.copy.box:GetText(), "for;n-123;1\naward;")
  dana.printed = ""
  dana.LC.LootShare.remind()
  same(dana.printed, "")

  sela.LC.Loot.copy()
  all.pass(3)
  leave(moro)
  assert(not (moro.printed or ""):find("loot copy", 1, true), "reminded although it was copied")
end)

local function colored(color, id, name)
  return ("|cff%s|Hitem:%d::|h[%s]|h|r"):format(color, id, name)
end

test("sends only unreserved loot of the chosen qualities to the chosen person", function()
  local w = lootWorld()
  local green, epic = colored("1eff00", 11, "Green Belt"), colored("a335ee", 12, "Epic Ring")
  local reserved, legendary = colored("0070dd", 278932, "Example Blade"), colored("ff8000", 13, "Legend")
  local plain, newer = colored("ffffff", 14, "Cloth"), "|cnIQ3:|Hitem:15::|h[Blue Hat]|h|r"
  w.open(green)
  w.pass(5)
  same(#w.given, 0)
  w.button("Loot"):Click()
  w.button("Settings"):Click()
  w.row("Send unreserved loot to one person"):Click()
  has(w.rows(), "Sela Ashwind")
  for _, b in ipairs(w.widgets) do
    if b.kind == "Button" and b.text == "Choose" and b.parent.name.text == "Sela Ashwind" then b:Click() end
  end
  same(w.row("Send unreserved loot to one person").detail.text, "Goes to Sela when you open a body.")
  same(w.row("      Epic items").action.text, "Off")
  w.button("Back to loot"):Click()
  has(w.rows(), "Sending unreserved loot to Sela.")
  w.open(green, reserved, epic, legendary, plain, newer)
  w.pass(5)
  same(table.concat(w.given, ", "), "Sela Ashwind Green Belt, Sela Ashwind Blue Hat")
  has(w.LC.Actions.notice, "2 items went to Sela Ashwind.")
  same(#w.LC.Loot.awards(), 0)

  w.LC.AutoLoot.setSends(4, true)
  w.far = "Sela Ashwind"
  w.open(epic, legendary)
  w.pass(5)
  same(#w.given, 2)
  has(w.LC.Actions.notice, "1 did not")
  w.far = nil
  -- A night without reserves can't tell what is reserved.
  w.LC.Night.current().sheets = {}
  w.open(epic)
  w.pass(5)
  same(#w.given, 2)
  w.raid, w.people = false, { w.people[1] }
  w.fire("GROUP_ROSTER_UPDATE")
  w.pass(15)
  same(w.LC.AutoLoot.person(), nil)
end)

test("notes who is there at each boss kill and copies it with the loot", function()
  local w = lootWorld()
  w.command("loot")
  local copy = w.button("Copy loot")
  local function text() return w.LC.Window.copy and w.LC.Window.copy.box:GetText() or "" end
  local function ends(boss, won) w.fire("ENCOUNTER_END", 1, boss, 3, 20, won) end
  ends("First Boss", 0)
  copy:Click()
  same(text(), "")
  has(w.LC.Actions.notice, "no loot or boss kill")

  ends("First Boss", 1)
  copy:Click()
  has(text(), ";First Boss;Dana Reed;Moro Dawnhoof;Sela Ashwind\nend;3")
  w.leave("Sela Ashwind")
  -- Names that are hidden at first are read a little later.
  w.hidden = true
  ends("Second Boss", 1)
  w.hidden = false
  w.pass(3)
  copy:Click()
  has(text(), "Sela Ashwind\nkill;")
  has(text(), ";Boss;Dana Reed;Moro Dawnhoof\nend;4")

  -- The other raid has its own list, and a dungeon counts for none.
  w.LC.Night.chooseRaid(2)
  same(#w.LC.Attendance.kills("n-123", 2), 0)
  w.raid = false
  ends("Dungeon Boss", 1)
  same(#w.LC.Night.db().kills, 2)
  w.raid = true
  w.LC.Night.db().kills[1].time = 1
  ends("Third Boss", 1)
  same(#w.LC.Night.db().kills, 2)
end)

-- Buffs for the ready check. minutes: how long is left, or nil for one that never ends.
local function buff(spell, name, minutes)
  return { spellId = spell, name = name, expirationTime = minutes and minutes * 60 or 0 }
end
local function had(spell, name, minutes)
  return { spell = spell, name = name or "Buff", left = minutes and minutes * 60 }
end
local FLASK, FED = 17626, 19710

test("ready: says who has no flask, food or elixir, and what runs out soon", function()
  local function warrior(name, ...)
    return { name = name, class = "Warrior", spec = "Fury", buffs = { ... } }
  end
  local agility, strength, power = had(17538), had(16323), had(16329)
  local result = LC.Ready.check({
    warrior("Moro Dawnhoof", had(FED, "Well Fed"), agility, strength, power),
    warrior("Tann Oxblood", had(FLASK), agility, strength),
    warrior("Sela Ashwind", had(FLASK, nil, 4), had(1243969, "XP", 30), agility, strength, power),
    warrior("Wisp Emberfall", had(FLASK, nil, 10), had(FED, "Well Fed", 1.5), agility, strength, power),
  })
  same(table.concat(LC.Ready.chat(result), "\n"), "No flask: Moro\nNo food: Tann\n"
    .. "No attack power elixir: Tann\nRuns out soon: Sela (flask, 4 min), Wisp (food, 2 min)")
  same(#result.unsure + #result.cant, 0)
end)

test("ready: what the game may hide or can't show is never called missing", function()
  local full = { had(FLASK), had(FED, "Well Fed") }
  local result = LC.Ready.check({
    { name = "Moro Dawnhoof", class = "Priest", spec = "Holy", buffs = full },
    { name = "Moro Ashwind", class = "Rogue", why = "offline" },
    -- No night says their spec, so only flask and food are checked.
    { name = "Tann Oxblood", class = "Warrior", buffs = full },
  })
  same(#LC.Ready.chat(result), 0)
  local text = table.concat(LC.Ready.lines(result), "\n")
  has(text, "Nothing else is missing.")
  has(text, "No Greater Cleric's Elixir: Moro Dawnhoof")
  has(text, "No mana regeneration elixir: Moro Dawnhoof")
  has(text, "Can't tell: Moro Ashwind (offline)")
  same(LC.Ready.lines(LC.Ready.check({ { name = "Tann", class = "Warrior", buffs = full } }))[1],
    "Everyone is ready.")

  -- The game shows only the officer's own buffs.
  local people = { { name = "Me", class = "Mage", buffs = full } }
  for i = 2, 8 do people[i] = { name = "Other" .. i, class = "Mage", buffs = {} } end
  result = LC.Ready.check(people)
  same(#result.missing, 0)
  same(#result.cant, 7)
end)

local function readyWorld()
  local w = World.new("Dana Reed")
  w.raid = true
  for _, name in ipairs({ "Moro Tester", "Tann Tester" }) do w.join(name) end
  w.people[1].buffs = { buff(FLASK, "Flask of the Titans", 100), buff(FED, "Well Fed", 30) }
  w.people[2].buffs = { buff(FED, "Well Fed", 30) }
  w.people[3].away = true
  return w
end

test("ready: the list opens at a ready check, follows drinking and posts only when told", function()
  local w = readyWorld()
  w.fire("READY_CHECK", "Dana Reed", 30)
  assert(w.shows("No flask: Moro"), "no list")
  assert(w.shows("Can't tell: Tann (too far away)"), "no can't tell")
  assert(w.shows("Paste the night to check elixirs too."), "no hint")
  same(#w.said, 0)
  w.button("Tell the raid"):Click()
  w.pass(2)
  same(table.concat(w.said, "|"), "RAID: No flask: Moro")

  w.people[2].buffs[2] = buff(17627, "Flask of Distilled Wisdom", 120)
  w.pass(3)
  assert(not w.shows("No flask"), "still says no flask")
  assert(not pcall(w.button, "Tell the raid"), "nothing to tell")
  w.fire("PLAYER_REGEN_DISABLED")
  assert(not w.shows("Can't tell"), "did not close for the fight")
end)

test("ready: opens only for the leader and assistants, and can be turned off", function()
  local w = readyWorld()
  w.leader = "Moro Tester"
  w.fire("READY_CHECK", "Moro Tester", 30)
  assert(not w.shows("No flask"), "opened for a raider")
  w.assistant = true
  w.fire("READY_CHECK", "Moro Tester", 30)
  w.button("At ready checks: on"):Click()
  w.fire("PLAYER_REGEN_DISABLED")
  w.fire("READY_CHECK", "Moro Tester", 30)
  assert(not w.shows("No flask"), "opened although off")
  w.command("ready")
  assert(w.shows("No flask: Moro"), "the command should open it")
  w.button("At ready checks: off"):Click()
  w.fire("PLAYER_REGEN_DISABLED")
  w.fire("READY_CHECK", "Moro Tester", 30)
  assert(w.shows("No flask: Moro"), "did not turn back on")
end)

test("ready: the button in the window checks the raid as it is now", function()
  local w = readyWorld()
  w.command("")
  w.paste(nightOf({ "Dana Reed", "Moro Tester", "Tann Tester" }))
  w.button("Ready?"):Click()
  assert(w.shows("No flask: Moro"), "no list")
  w.fire("PLAYER_REGEN_DISABLED")
  w.people[2].buffs[2] = buff(17627, "Flask of Distilled Wisdom", 120)
  w.button("Ready?"):Click()
  assert(not w.shows("No flask"), "shows an old result")
end)

test("ready: takes the spec from the pasted night", function()
  local w = readyWorld()
  w.command("")
  w.paste(nightOf({ "Dana Reed", "Moro Tester", "Tann Tester" }))
  w.command("ready")
  assert(w.shows("No spell power elixir: Dana, Moro"), "no elixirs from the night")
end)

print(("%d passed, %d failed"):format(passed, failed))
os.exit(failed == 0 and 0 or 1)
