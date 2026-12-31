-- Puts won items in the trade window and notices when they changed hands. It never accepts a trade.
local _, LC = ...

local Trade = {}
LC.Trade = Trade

local PUT_EVERY = 0.4

local open, partner = false, nil
-- What the window held when somebody last accepted. Changing anything afterwards undoes accepting.
local agreed = {}

function Trade.fills()
  return LC.Night.db().loot.fill ~= false
end

function Trade.setFills(on)
  LC.Night.db().loot.fill = on
end

function Trade.opensItself()
  return LC.Night.db().loot.trade ~= false
end

function Trade.setOpensItself(on)
  LC.Night.db().loot.trade = on
end

-- Called right after an award from the bags, still within the press of the button. When the winner is too far
-- away the game refuses, and the item stays on the list.
function Trade.afterAward(name)
  if open or not Trade.opensItself() or LC.Game.inCombat() then return end
  Trade.start(name)
end

function Trade.start(name)
  local key = LC.Text.key
  if LC.Game.inCombat() then return LC.Actions.say("Trade after the fight.") end
  for _, member in ipairs(LC.Game.members() or {}) do
    if key(member.name) == key(name) then
      LC.Game.openTrade(member)
      return LC.Actions.say(("Asking %s to trade. If nothing happens, stand closer."):format(name))
    end
  end
  LC.Actions.say(("%s is not in the group."):format(name))
end

local function fill()
  local mine = {}
  Trade.filling = mine
  local queue, used = LC.Loot.toTrade(partner), {}
  local before = 0
  for _, n in pairs(LC.Game.itemsInTrade()) do before = before + n end
  while #queue > LC.Game.TRADE_SLOTS - before do table.remove(queue) end
  local wanted = #queue
  if wanted == 0 then return end
  local function step()
    -- With the window closed the same call would use or equip the item.
    if not open or Trade.filling ~= mine then return end
    local award = table.remove(queue, 1)
    if not award then
      local now = 0
      for _, n in pairs(LC.Game.itemsInTrade()) do now = now + n end
      return LC.Actions.say(now - before >= wanted
        and ("Check the items for %s, then accept."):format(partner)
        or ("Not everything for %s went in. Add the rest yourself."):format(partner))
    end
    for _, item in ipairs(LC.Loot.bagItems()) do
      local place = item.bag .. ":" .. item.bagSlot
      if item.id == award.item and not used[place] then
        used[place] = true
        LC.Game.putInTrade(item)
        break
      end
    end
    LC.Game.after(PUT_EVERY, step)
  end
  step()
end

-- If the game leaves out the last name, a first name counts when only one person in the group has it.
local function fullName(name)
  if not name or name:find(" ") then return name end
  local found
  for _, member in ipairs(LC.Game.members() or {}) do
    if LC.Text.key(LC.Text.firstName(member.name)) == LC.Text.key(name) then
      if found then return name end
      found = member.name
    end
  end
  return found or name
end

function Trade.opened()
  open, agreed = true, {}
  partner = fullName(LC.Game.tradePartner())
  LC.Loot.bagsChanged()
  if not partner or not Trade.fills() then return end
  -- The window needs a moment before it takes items.
  LC.Game.after(0.5, function() if open and partner then fill() end end)
end

function Trade.closed()
  open = false
end

function Trade.accepted(player, target)
  if open and (player == 1 or target == 1) then agreed = LC.Game.itemsInTrade() end
end

-- The game says that the trade went through after or before it closes the window.
function Trade.done()
  if not partner then return end
  for _, award in ipairs(LC.Loot.toTrade(partner)) do
    if (agreed[award.item] or 0) > 0 then
      agreed[award.item] = agreed[award.item] - 1
      award.traded = true
    end
  end
  partner, agreed = nil, {}
  LC.Loot.bagsChanged()
  if LC.onChange then LC.onChange() end
end
