-- Who may roll on an item, and who is ahead. Calls nothing from the game.
local _, LC = ...

local LootRules = {}
LC.LootRules = LootRules

local MAIN, OFF = 100, 99

-- The members who reserved an item, as a list. reserves: { item, name } for the raid's whole sheet.
-- standIns: as in Compare.match, because an officer said that this is the same person.
function LootRules.reservers(reserves, item, members, standIns)
  local people, seen = {}, {}
  for _, r in ipairs(reserves) do
    local key = LC.Text.key(r.name)
    if r.item == item and not seen[key] then
      seen[key] = true
      people[#people + 1] = { name = r.name, known = r.name:find(" ") ~= nil }
    end
  end
  local result = {}
  for _, pair in ipairs(LC.Compare.match(people, members, standIns).here) do
    result[#result + 1] = pair.member
  end
  table.sort(result, function(a, b) return a.name < b.name end)
  return result
end

function LootRules.isReserved(reserves, item)
  for _, r in ipairs(reserves) do
    if r.item == item then return true end
  end
  return false
end

-- rolls: { name, roll, low, high } in the order they came in. members: everyone in the raid.
-- allowed: the names that may roll, or nil for everyone.
-- Returns the rolls that count, best first, each { name, roll, off, tie }, and the others with why.
function LootRules.order(rolls, members, allowed)
  local key = LC.Text.key
  local here, may, rolled = {}, {}, {}
  for _, m in ipairs(members) do here[key(m.name)] = true end
  for _, name in ipairs(allowed or {}) do may[key(name)] = true end

  local good, ignored = {}, {}
  for place, r in ipairs(rolls) do
    local name, why = key(r.name), nil
    if not here[name] then why = "not in the raid"
    elseif allowed and not may[name] then why = "may not roll"
    elseif r.low ~= 1 or (r.high ~= MAIN and r.high ~= OFF) then
      why = ("rolled %d to %d"):format(r.low, r.high)
    elseif rolled[name] then why = "rolled again" end
    if why then ignored[#ignored + 1] = { name = r.name, roll = r.roll, why = why }
    else
      rolled[name] = true
      good[#good + 1] = { name = r.name, roll = r.roll, off = r.high == OFF, place = place }
    end
  end
  table.sort(good, function(a, b)
    if a.off ~= b.off then return b.off end
    if a.roll ~= b.roll then return a.roll > b.roll end
    return a.place < b.place
  end)
  for i, r in ipairs(good) do
    local first = good[1]
    r.tie = i > 1 and r.off == first.off and r.roll == first.roll
    if r.tie then first.tie = true end
  end
  return good, ignored
end

-- The names of everyone tied for the best roll, or nil.
function LootRules.tied(good)
  local names = {}
  for _, r in ipairs(good) do if r.tie then names[#names + 1] = r.name end end
  return #names > 1 and names or nil
end
