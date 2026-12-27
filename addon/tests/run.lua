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
  has(w.rows(), "Missing (19)")
  w.button("Invite"):Click()
  w.pass(60)
  same(#w.people, 20)
  same(#w.invited, 19)
  same(w.raid, true)
  w.pass(2)
  assert(not w.rows():find("Missing"), "nobody should be missing")
  has(w.LC.Actions.notice, "Check the loot method")

  -- Mix the groups up, with a guest in the way.
  w.leave("Tnna Tester")
  w.join("Pug One")
  for i, p in ipairs(w.people) do p.group = (i - 1) % 4 + 1 end
  w.fire("GROUP_ROSTER_UPDATE")
  w.pass(2)
  has(w.rows(), "Not on the roster (1)")
  has(w.rows(), "In the wrong group")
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
  has(w.rows(), "Missing (3)")
  has(w.rows(), "Cnna Tester: Fire Mage, declined")
  has(w.rows(), "Hnna Tester: Fire Mage, not online")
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
  has(w.rows(), "Missing (3)")
  has(w.rows(), "Kev: Frost Mage, no in-game name")
  has(w.rows(), "Bench (1)")
  local function row(text)
    for _, x in ipairs(w.widgets) do if rawget(x, "note") and x.name.text == text then return x end end
  end
  row("Alt Name"):Click()
  has(w.rows(), "Who is Alt Name? (3)")
  row("Moro Dawnhoof"):Click()
  has(w.rows(), "here as Moro Dawnhoof")

  w.paste("LASTCALL;1\nnight;x")
  has(w.LC.Actions.notice, "Part of the text is missing")
  same(w.LC.Night.current().id, "n-123")
  for _, x in ipairs(w.widgets) do if x.kind == "EditBox" then x:SetText(SAMPLE) end end
  w.button("Read night"):Click()
  same(w.LC.Night.raid().number, 1)
  has(w.rows(), "here as Moro Dawnhoof")
  w.paste(nightOf({ "Moro Dawnhoof" }, "n-2"))
  has(w.rows(), "Missing (1)")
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
  has(w.rows(), "Master Looter: Bo Second: click to choose")
  local function row(text)
    for _, x in ipairs(w.widgets) do
      if rawget(x, "note") and x.shown and x.name.text == text then return x end
    end
  end
  row("Master Looter: Bo Second"):Click()
  has(w.rows(), "Who is the Master Looter?")
  row("Anna Tester"):Click()
  w.pass(1)
  same(w.looter, "Anna Tester")
  has(w.rows(), "Master Looter: Anna Tester")

  w.stuck = true
  w.command("ml Bo Second")
  w.pass(5)
  has(w.LC.Actions.notice, "The game did not make Bo Second")
  w.leader = "Bo Second"
  w.command("ml Bo Second")
  has(w.LC.Actions.notice, "Only the group leader")
end)

test("shows boss jobs and posts one boss to raid chat", function()
  local w = World.new("Moro Dawnhoof")
  w.command("")
  w.paste(SAMPLE)
  w.button("Raid 1"):Click()
  w.raid = true
  w.join("Kev Stoneward")
  local function row(text)
    for _, x in ipairs(w.widgets) do
      if rawget(x, "note") and x.shown and x.name.text == text then return x end
    end
    error("there is no row called " .. text)
  end
  w.pass(1)
  row("Boss jobs"):Click()
  has(w.rows(), "Interrupt Shriek (Skull): Call your turn")
  has(w.rows(), "    1. Kev Stoneward\n")
  has(w.rows(), "    2. open\n")
  has(w.rows(), "    3. Sela Ashwind: not in the group")
  has(w.rows(), "Whole raid\nPull trash\n    Moro Dawnhoof")

  row("Kathris").invite:Click()
  w.pass(5)
  same(table.concat(w.said, "\n"), "RAID: Jobs for Kathris:\nRAID: {skull} Interrupt Shriek: "
    .. "1. Kev Stoneward, 2. open, 3. Sela Ashwind (not here). Call your turn")

  w.locked, w.said = true, {}
  row("Whole raid").invite:Click()
  has(w.LC.Actions.notice, "does not let addons post here")
  same(w.LC.Window.copy.box:GetText(), "Jobs for the whole raid:\nPull trash: Moro Dawnhoof")
  row("Boss jobs"):Click()
  has(w.rows(), "Missing (1)")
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
  has(w.printed, "ok: read a roll by Moro Dawnhoof: 57 (1 to 99)")
  w.combat = true
  w.fire("PLAYER_REGEN_DISABLED")
  w.pass(3)
  has(w.printed, "names have a last name during a fight")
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
  has(table.concat(w.env.LastCallRaidsDB.check, "\n"), "ok: two moves in a row")
  w.command("check copy")
  w.command("help")
  has(w.printed, "/lc opens the window")
end)

print(("%d passed, %d failed"):format(passed, failed))
os.exit(failed == 0 and 0 or 1)
