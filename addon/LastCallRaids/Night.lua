-- The pasted night and the raid this officer leads, kept between sessions in LastCallRaidsDB.
local _, LC = ...

local Night = {}
LC.Night = Night

local function db()
  LastCallRaidsDB = LastCallRaidsDB or {}
  local saved = LastCallRaidsDB
  saved.version = 1
  saved.standIns = saved.standIns or {}
  saved.window = saved.window or {}
  -- By member name. set: the role each person had when the addon last looked after it. picked: the role an
  -- officer chose in the window instead of the planned one.
  saved.roles = saved.roles or { set = {}, picked = {} }
  -- Everything awarded in the last weeks, and what the officer chose on the loot page.
  saved.awards = saved.awards or {}
  saved.loot = saved.loot or {}
  -- By item number: when it was first on a body that this Master Looter opened.
  saved.dropped = saved.dropped or {}
  -- By award id: awards that were taken back before this copy heard of them.
  saved.undone = saved.undone or {}
  -- By night and raid: when loot was last awarded that nobody has copied since.
  saved.uncopied = saved.uncopied or {}
  -- Each boss kill: time, boss, night, raid and the names of everyone who was there.
  saved.kills = saved.kills or {}
  return saved
end
Night.db = db

function Night.current()
  return db().night
end

-- Returns true, or false and what is wrong. A bad paste changes nothing.
function Night.load(text)
  local night, problem = LC.NightText.read(text)
  if not night then return false, problem end
  local saved = db()
  if not saved.night or saved.night.id ~= night.id then
    saved.raid, saved.standIns, saved.roles = nil, {}, { set = {}, picked = {} }
  end
  saved.night = night
  if not LC.NightText.raid(night, saved.raid) then
    saved.raid = #night.raids == 1 and night.raids[1].number or nil
  end
  return true
end

-- Loot and boss kills stay, and come back into view when the same night is pasted again.
function Night.clear()
  local saved = db()
  saved.night, saved.raid, saved.standIns, saved.roles = nil, nil, {}, { set = {}, picked = {} }
end

function Night.raid()
  local saved = db()
  return saved.night and LC.NightText.raid(saved.night, saved.raid)
end

function Night.chooseRaid(number)
  db().raid = number
end

function Night.standIn(memberName, person)
  db().standIns[LC.Text.key(memberName)] = person and LC.Text.key(person.name) or nil
end

function Night.standInFor(memberName)
  return db().standIns[LC.Text.key(memberName)] ~= nil
end

-- Everything the raid page shows. misplaced is only filled in a raid, because a party has one group.
function Night.lists(members, inRaid)
  local raid = Night.raid()
  local match = LC.Compare.match(raid.people, members, db().standIns)
  local bench = LC.Compare.match(Night.current().bench, match.extra)
  local lists = {
    missing = match.missing, here = {}, misplaced = {}, extra = bench.extra,
    bench = bench.missing, benchHere = bench.here,
  }
  for _, pair in ipairs(match.here) do
    local wrong = inRaid and pair.member.group ~= pair.person.group
    table.insert(wrong and lists.misplaced or lists.here, pair)
  end
  return lists
end

-- The bosses that have jobs. A night saved by an older addon has none until it is pasted again.
function Night.jobs()
  local raid = Night.raid()
  return raid and raid.jobs or {}
end

-- The group with everyone's buffs, and the spec the night gives each. Nil when the game hides names.
function Night.readiness(members)
  local night, saved = Night.current(), db()
  local people = {}
  for _, raid in ipairs(night and night.raids or {}) do
    for _, p in ipairs(raid.people) do people[#people + 1] = p end
  end
  for _, p in ipairs(night and night.bench or {}) do people[#people + 1] = p end
  local spec = {}
  for _, pair in ipairs(LC.Compare.match(people, members, saved.standIns).here) do
    -- The game says "MAGE" and the planner "Mage". A stand-in of another class has another spec.
    if pair.person.class:upper() == (pair.member.class or ""):upper() then
      spec[pair.member] = pair.person.spec
    end
  end
  local result = {}
  for i, m in ipairs(members) do
    local buffs, why = LC.Game.buffs(m)
    result[i] = { name = m.name, class = m.class, spec = spec[m], buffs = buffs, why = why }
  end
  return result
end

-- Says who does a rostered person's jobs: their name in the group, and whether they are in it.
function Night.whoIs(members)
  local here, key = {}, LC.Text.key
  for _, pair in ipairs(LC.Compare.match(Night.raid().people, members, db().standIns).here) do
    here[key(pair.person.name)] = pair.member.name
  end
  return function(person)
    local name = here[key(person.name)]
    return name or person.name, name ~= nil
  end
end

-- Jobs only carry names, so the class comes from the roster.
function Night.classOf(person)
  for _, p in ipairs(Night.raid().people) do
    if LC.Text.key(p.name) == LC.Text.key(person.name) then return p.class end
  end
end

-- Where everyone in the raid should go, for Groups.next.
function Night.wanted(members)
  local want = {}
  for _, pair in ipairs(LC.Compare.match(Night.raid().people, members, db().standIns).here) do
    want[pair.member] = pair.person.group
  end
  local result = {}
  for i, m in ipairs(members) do result[i] = { index = m.index, group = m.group, want = want[m] } end
  return result
end

function Night.pickedRole(memberName)
  return db().roles.picked[LC.Text.key(memberName)]
end

-- role: nil goes back to the planned one.
function Night.pickRole(memberName, role)
  local roles, key = db().roles, LC.Text.key(memberName)
  roles.picked[key], roles.set[key] = role, nil
end

function Night.roleSeen(memberName, role)
  db().roles.set[LC.Text.key(memberName)] = role
end

-- The role everyone in the group should have and the one they have now, for Roles.next.
function Night.roles(members)
  local planned, saved = {}, db().roles
  for _, pair in ipairs(LC.Compare.match(Night.raid().people, members, db().standIns).here) do
    planned[pair.member] = LC.Roles.planned(pair.person)
  end
  local result = {}
  for i, m in ipairs(members) do
    local key = LC.Text.key(m.name)
    result[i] = {
      member = m, want = saved.picked[key] or planned[m], planned = planned[m],
      now = LC.Game.roleOf(m), set = saved.set[key],
    }
  end
  return result
end

local wasHere = {}

-- The game forgets the role of someone who leaves. If they come back, that is not a change by hand. Only
-- people seen leaving count, because right after logging in the group can look empty for a moment.
function Night.watchLeavers()
  local members = LC.Game.inGroup() and LC.Game.members() or {}
  if LC.Game.inGroup() and #members == 0 then return end
  local here = {}
  for _, m in ipairs(members) do here[LC.Text.key(m.name)] = true end
  for key in pairs(wasHere) do
    if not here[key] then db().roles.set[key] = nil end
  end
  wasHere = here
end

-- The reserves of the sheet this raid uses, pugs included.
function Night.reserves()
  local raid = Night.raid()
  local sheet = raid and Night.current().sheets[raid.sheet]
  return sheet and sheet.reserves or {}
end

function Night.reservers(item, members)
  return LC.LootRules.reservers(Night.reserves(), item, members, db().standIns)
end
