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
    saved.raid, saved.standIns = nil, {}
  end
  saved.night = night
  if not LC.NightText.raid(night, saved.raid) then
    saved.raid = #night.raids == 1 and night.raids[1].number or nil
  end
  return true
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
