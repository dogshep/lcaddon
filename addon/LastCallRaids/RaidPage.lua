-- The raid page: who is here and who is not, as the groups the planner made.
local _, LC = ...

local RaidPage = {}
LC.RaidPage = RaidPage

local TILE, GAP, ROW = 23, 3, 24
local GROUP_SIZE = 5
-- The member on another character that the officer selected first.
local standInFrom
local choosingLooter = false
-- The name of the member whose role is being chosen.
local choosingRole

-- The short notes on a tile, in more words.
local LONGER = {
  ["not online"] = "The game cannot find them. They are offline, or the name is wrong.",
  ["declined"] = "They declined the invite or did not answer it.",
  ["in a group"] = "They are already in a group, or already invited.",
}

function RaidPage.reset()
  standInFrom, choosingLooter, choosingRole = nil, false, nil
end

function RaidPage.chooseLooter()
  standInFrom, choosingLooter, choosingRole = nil, true, nil
end

local function chooseRole(member)
  return function()
    standInFrom, choosingRole = nil, member.name
    LC.Window.refresh()
  end
end

local function inviteOne(person)
  return person.known and function()
    LC.Actions.invite({ person }, LC.Night.raid().size)
  end or nil
end

local function describe(person)
  -- gsub also returns a count, which would become a line of its own.
  local text = (person.spec .. " " .. person.class):gsub("^ ", "")
  return text
end

local function missingTile(p)
  local answer = LC.Actions.answers[LC.Text.key(p.name)]
  local tile = {
    name = p.name, class = p.class, ground = "missing", noteColor = "missing",
    note = not p.known and "no game name" or answer or "missing",
    tip = { p.name, describe(p) },
  }
  if not p.known then tile.tip[3] = "Add their in-game name in the planner, or invite them yourself." end
  if LONGER[answer] then tile.tip[3] = LONGER[answer] end
  if standInFrom then
    tile.tip[#tile.tip + 1] = "Click if this is " .. standInFrom .. "."
    tile.onClick = function()
      LC.Night.standIn(standInFrom, p)
      standInFrom = nil
      LC.Window.refresh()
    end
  else
    tile.onClick = inviteOne(p)
    if tile.onClick then tile.tip[#tile.tip + 1] = "Click to invite." end
  end
  return tile
end

local function undoStandIn(name)
  return function()
    LC.Night.standIn(name, nil)
    choosingRole = nil
    LC.Window.refresh()
  end
end

local function hereTile(x, misplaced)
  local tile = { name = x.member.name, class = x.person.class, ground = "plain", tip = { x.member.name } }
  tile.tip[2] = describe(x.person)
  if misplaced then
    tile.ground, tile.noteColor = "move", "beer"
    tile.note = ("move to %d"):format(x.person.group)
  elseif x.member.online == false then
    tile.note = "offline"
  end
  local canSet, standIn = LC.Game.canSetRoles(), LC.Night.standInFor(x.member.name)
  if standIn then
    tile.note = tile.note or "stand-in"
    tile.tip[3] = "Here as " .. x.person.name .. "." .. (canSet and "" or " Click to undo.")
  end
  local role = LC.Game.inGroup() and LC.Game.roleOf(x.member)
  if role == "TANK" or role == "HEALER" then tile.note = tile.note or LC.Roles.names[role]:lower() end
  if canSet and not standInFrom then
    tile.tip[#tile.tip + 1] = standIn and "Click to change their role or undo the stand-in."
      or "Click to change their role."
    tile.onClick = chooseRole(x.member)
  elseif standIn then
    tile.onClick = undoStandIn(x.member.name)
  end
  return tile
end

-- The groups as lists of tiles. Missing people stand where the planner put them.
function RaidPage.groups(lists, size)
  local groups = {}
  for i = 1, math.max(1, math.ceil(size / GROUP_SIZE)) do groups[i] = {} end
  local function put(number, tile)
    for i = #groups + 1, number do groups[i] = {} end
    table.insert(groups[number], tile)
  end
  for _, x in ipairs(lists.here) do put(x.person.group, hereTile(x)) end
  for _, x in ipairs(lists.misplaced) do put(x.member.group, hereTile(x, true)) end
  for _, p in ipairs(lists.missing) do put(p.group, missingTile(p)) end

  -- First names are enough, unless two people share one.
  local count = {}
  for _, group in ipairs(groups) do
    for _, tile in ipairs(group) do
      local first = LC.Text.key(LC.Text.firstName(tile.name))
      count[first] = (count[first] or 0) + 1
    end
  end
  for _, group in ipairs(groups) do
    for _, tile in ipairs(group) do
      local first = LC.Text.firstName(tile.name)
      tile.text = count[LC.Text.key(first)] == 1 and first or tile.name
    end
  end
  return groups
end

local function drawGroups(canvas, groups, y, width)
  local columns = 2
  local wide = (width - 10) / columns
  for first = 1, #groups, columns do
    local most = 0
    for col = 0, columns - 1 do
      local group = groups[first + col]
      if group then
        local x = col * (wide + 10)
        canvas.add({
          x = x, y = y, width = wide, height = 16, header = true, text = "Group " .. (first + col),
        })
        for i, tile in ipairs(group) do
          tile.x, tile.y = x, y + 18 + (i - 1) * (TILE + GAP)
          tile.width, tile.height = wide, TILE
          canvas.add(tile)
        end
        most = math.max(most, #group)
      end
    end
    y = y + 18 + most * (TILE + GAP) + 8
  end
  return y
end

local function section(canvas, y, title, some, each)
  if #some == 0 then return y end
  canvas.add({ y = y, height = 18, header = true, text = ("%s (%d)"):format(title, #some) })
  y = y + 20
  for _, x in ipairs(some) do
    local line = each(x)
    line.y, line.height, line.ground = y, ROW, "plain"
    canvas.add(line)
    y = y + ROW + GAP
  end
  return y + 6
end

local function drawLooters(canvas, members)
  canvas.add({
    y = 0, header = true, text = "Who is the Master Looter?", button = "Cancel",
    onButton = function()
      choosingLooter = false
      LC.Window.refresh()
    end,
  })
  for i, member in ipairs(members) do
    canvas.add({
      y = i * (ROW + GAP), height = ROW, ground = "plain", text = member.name, class = member.class,
      onClick = function()
        choosingLooter = false
        LC.Actions.masterLooter(member.name)
      end,
    })
  end
  return (#members + 1) * (ROW + GAP)
end

local function drawRoles(canvas, member, x)
  canvas.add({
    y = 0, header = true, text = ("Which role for %s?"):format(member.name), button = "Cancel",
    onButton = function()
      choosingRole = nil
      LC.Window.refresh()
    end,
  })
  local y = ROW + GAP
  for _, role in ipairs(LC.Roles.order) do
    local notes = {}
    if role == x.now then notes[1] = "now" end
    if role == x.planned then notes[#notes + 1] = "planned" end
    canvas.add({
      y = y, height = ROW, ground = "plain", text = LC.Roles.names[role], note = table.concat(notes, ", "),
      onClick = function()
        choosingRole = nil
        LC.Actions.pickRole(member.name, role ~= x.planned and role or nil)
      end,
    })
    y = y + ROW + GAP
  end
  if LC.Night.standInFor(member.name) then
    canvas.add({
      y = y + 8, height = ROW, ground = "plain", text = "Undo the stand-in",
      onClick = undoStandIn(member.name),
    })
    y = y + 8 + ROW + GAP
  end
  return y
end

-- Returns how far down it drew.
function RaidPage.draw(canvas, members, lists, width)
  if choosingLooter and LC.Game.isLeader() then return drawLooters(canvas, members) end
  if choosingRole and LC.Game.canSetRoles() then
    for _, x in ipairs(LC.Night.roles(members)) do
      if x.member.name == choosingRole then return drawRoles(canvas, x.member, x) end
    end
  end
  choosingRole = nil
  local canSet = LC.Game.canSetRoles() and not standInFrom
  local y = 0
  if standInFrom then
    canvas.add({
      y = 0, height = ROW, ground = "move", text = ("Who is %s?"):format(standInFrom),
      note = "click the missing person", noteColor = "beer", button = "Cancel",
      onButton = function()
        standInFrom = nil
        LC.Window.refresh()
      end,
    })
    y = ROW + 8
  end
  y = drawGroups(canvas, RaidPage.groups(lists, LC.Night.raid().size), y, width)
  y = section(canvas, y, "Not on the roster", lists.extra, function(m)
    return {
      text = m.name, class = m.class,
      note = standInFrom ~= m.name and "click if this is someone missing" or nil,
      button = canSet and "Role" or nil, onButton = chooseRole(m),
      onClick = function()
        standInFrom = m.name
        LC.Window.refresh()
      end,
    }
  end)
  y = section(canvas, y, "From the bench", lists.benchHere, function(x)
    return { text = x.member.name, class = x.person.class, note = describe(x.person),
      button = canSet and "Role" or nil, onButton = chooseRole(x.member) }
  end)
  return section(canvas, y, "Bench", lists.bench, function(p)
    local answer = LC.Actions.answers[LC.Text.key(p.name)]
    return {
      text = p.name, class = p.class,
      note = not p.known and "no game name" or answer or describe(p),
      button = p.known and "Invite" or nil, onButton = inviteOne(p),
    }
  end)
end
