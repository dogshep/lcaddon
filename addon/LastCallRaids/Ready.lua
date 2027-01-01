-- Who isn't ready for a pull: what everyone has on, against what their spec needs. Calls nothing from
-- the game.
local _, LC = ...

local Ready = {}
LC.Ready = Ready

-- Seconds. A flask or food with less than this left is worth saying before the pull.
local SOON = 10 * 60
-- Every food gives a buff with this name, and each its own number. Logs show this other one too.
local FOOD_NAME = "Well Fed"
local FOOD_SPELL = 1243969
-- With this many people, nobody else having any buff means the game is not showing them.
local CROWD = 5

local function plain(text)
  return (text:lower():gsub("[^a-z]", ""))
end

local function groupsFor(class, spec)
  for className, specs in pairs(LC.Consumes.elixirs) do
    if plain(className) == plain(class or "") then
      for specName, groups in pairs(specs) do
        if plain(specName) == plain(spec or "") then return groups end
      end
    end
  end
end

local function isFood(buff)
  return buff.spell == FOOD_SPELL or (buff.name or ""):sub(1, #FOOD_NAME) == FOOD_NAME
end

local function isFlask(buff)
  for _, spell in ipairs(LC.Consumes.flasks) do
    if buff.spell == spell then return true end
  end
end

-- Seconds left of the longest-lasting buff that fits, math.huge if it never ends, nil if there is none.
local function longest(buffs, fits)
  local most
  for _, buff in ipairs(buffs) do
    if fits(buff) then most = math.max(most or 0, buff.left or math.huge) end
  end
  return most
end

-- First names, unless two people share one.
local function shortNames(people)
  local count = {}
  for _, p in ipairs(people) do
    local first = LC.Text.key(LC.Text.firstName(p.name))
    count[first] = (count[first] or 0) + 1
  end
  local short = {}
  for _, p in ipairs(people) do
    local first = LC.Text.firstName(p.name)
    short[p] = count[LC.Text.key(first)] == 1 and first or p.name
  end
  return short
end

-- Collects names under a heading, keeping the order in which the headings first appear.
local function add(list, label, name)
  for _, entry in ipairs(list) do
    if entry.label == label then
      entry.names[#entry.names + 1] = name
      return
    end
  end
  list[#list + 1] = { label = label, names = { name } }
end

-- people: { name, class, spec, buffs, why }. spec is nil when the night doesn't say. buffs is a list of
-- { spell, name, left }, or nil with why when they can't be read. Returns four lists: missing and
-- unsure hold { label, names }, soon and cant hold lines of "name (why)".
function Ready.check(people)
  local result = { missing = {}, soon = {}, unsure = {}, cant = {} }
  local short = shortNames(people)
  local empty, read = 0, 0
  for _, p in ipairs(people) do
    if p.buffs then
      read = read + 1
      if #p.buffs == 0 then empty = empty + 1 end
    end
  end
  local hidden = empty >= CROWD and read - empty <= 1

  local noFlask, noFood, elixirs, unsure = {}, {}, {}, {}
  for _, p in ipairs(people) do
    local name = short[p]
    if not p.buffs or (hidden and #p.buffs == 0) then
      result.cant[#result.cant + 1] = ("%s (%s)"):format(name, p.why or "the game shows no buffs")
    else
      local running = {}
      local flask, food = longest(p.buffs, isFlask), longest(p.buffs, isFood)
      if not flask then noFlask[#noFlask + 1] = name
      elseif flask < SOON then running[#running + 1] = { "flask", flask } end
      if not food then noFood[#noFood + 1] = name
      elseif food < SOON then running[#running + 1] = { "food", food } end
      for _, x in ipairs(running) do
        result.soon[#result.soon + 1] = ("%s (%s, %d min)"):format(name, x[1], math.ceil(x[2] / 60))
      end
      for _, group in ipairs(groupsFor(p.class, p.spec) or {}) do
        local found = longest(p.buffs, function(buff)
          for _, spell in ipairs(group.spells) do
            if buff.spell == spell then return true end
          end
        end)
        if not found then add(group.hidden and unsure or elixirs, "No " .. group.name, name) end
      end
    end
  end
  if #noFlask > 0 then result.missing[#result.missing + 1] = { label = "No flask", names = noFlask } end
  if #noFood > 0 then result.missing[#result.missing + 1] = { label = "No food", names = noFood } end
  for _, entry in ipairs(elixirs) do result.missing[#result.missing + 1] = entry end
  result.unsure = unsure
  return result
end

local function line(label, names)
  return label .. ": " .. table.concat(names, ", ")
end

-- What is posted to raid chat: only what is sure.
function Ready.chat(result)
  local lines = {}
  local function post(text)
    for _, part in ipairs(LC.Jobs.wrap(text)) do lines[#lines + 1] = part end
  end
  for _, entry in ipairs(result.missing) do post(line(entry.label, entry.names)) end
  if #result.soon > 0 then post(line("Runs out soon", result.soon)) end
  return lines
end

-- What the officer's window says.
function Ready.lines(result)
  local lines = {}
  for _, entry in ipairs(result.missing) do lines[#lines + 1] = line(entry.label, entry.names) end
  if #result.soon > 0 then lines[#lines + 1] = line("Runs out soon", result.soon) end
  if #lines == 0 then
    lines[1] = (#result.unsure > 0 or #result.cant > 0) and "Nothing else is missing."
      or "Everyone is ready."
  end
  if #result.unsure > 0 then
    lines[#lines + 1] = ""
    lines[#lines + 1] = "Not sure, because the game may hide these:"
    for _, entry in ipairs(result.unsure) do lines[#lines + 1] = line(entry.label, entry.names) end
  end
  if #result.cant > 0 then
    lines[#lines + 1] = ""
    lines[#lines + 1] = line("Can't tell", result.cant)
  end
  return lines
end
