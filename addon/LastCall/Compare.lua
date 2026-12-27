-- Compares the roster with the people in the group. Calls nothing from the game.
local _, LC = ...

local Compare = {}
LC.Compare = Compare

-- people: the roster of one raid, or the bench. members: { name, group, online } for each person in
-- the group. standIns: the key of a member's name to the key of the rostered name they stand in for.
-- Returns three lists:
--   here: { person, member } for everyone who was found
--   missing: people who are not in the group
--   extra: members who are not on the list
function Compare.match(people, members, standIns)
  local key, firstName = LC.Text.key, LC.Text.firstName
  local memberOf, taken = {}, {}

  local function pair(person, member)
    memberOf[person], taken[member] = member, true
  end

  for _, member in ipairs(members) do
    local wanted = standIns and standIns[key(member.name)]
    for _, person in ipairs(wanted and people or {}) do
      if key(person.name) == wanted and not memberOf[person] then
        pair(person, member)
        break
      end
    end
  end
  for _, person in ipairs(people) do
    for _, member in ipairs(members) do
      if not memberOf[person] and not taken[member] and key(person.name) == key(member.name) then
        pair(person, member)
      end
    end
  end

  -- A first name alone counts only when exactly one person on each side has it.
  local function byFirst(list, used)
    local found = {}
    for _, x in ipairs(list) do
      if not used[x] then
        local first = key(firstName(x.name))
        found[first] = found[first] or {}
        table.insert(found[first], x)
      end
    end
    return found
  end
  local free, waiting = byFirst(members, taken), byFirst(people, memberOf)
  for first, some in pairs(waiting) do
    local person, member = some[1], free[first] and free[first][1]
    local short = not person.known or not person.name:find(" ")
    if #some == 1 and member and #free[first] == 1 and short then pair(person, member) end
  end

  local result = { here = {}, missing = {}, extra = {} }
  for _, person in ipairs(people) do
    if memberOf[person] then
      table.insert(result.here, { person = person, member = memberOf[person] })
    else
      table.insert(result.missing, person)
    end
  end
  for _, member in ipairs(members) do
    if not taken[member] then table.insert(result.extra, member) end
  end
  return result
end
