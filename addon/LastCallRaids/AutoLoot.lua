-- What happens to loot by itself when the Master Looter opens a body: they keep all of it to hand out later,
-- which is on unless they turn it off, or what nobody reserved goes to one person.
local _, LC = ...

local AutoLoot = {}
LC.AutoLoot = AutoLoot

-- Legendary is never offered, because somebody has to decide that.
AutoLoot.QUALITIES = {
  { number = 2, name = "Uncommon" }, { number = 3, name = "Rare" }, { number = 4, name = "Epic" },
}

local function choice()
  return LC.Night.db().loot.auto
end

-- Who gets it, or nil when it is off.
function AutoLoot.person()
  return choice() and choice().name
end

-- Epic starts off, because people usually want to roll for those.
function AutoLoot.sendTo(name)
  LC.Night.db().loot.auto = name and { name = name, qualities = { [2] = true, [3] = true } } or nil
  if name then LC.Night.db().loot.keep = nil end
end

-- The guild hands out loot at the end of the raid, so this is on until the Master Looter turns it off or
-- chooses somebody for unreserved loot.
function AutoLoot.keepsAll()
  local keep = LC.Night.db().loot.keep
  if keep == nil then return choice() == nil end
  return keep
end

function AutoLoot.setKeepsAll(on)
  LC.Night.db().loot.keep = on and true or false
  if on then AutoLoot.sendTo(nil) end
end

function AutoLoot.sends(quality)
  return choice() ~= nil and choice().qualities[quality] == true
end

function AutoLoot.setSends(quality, on)
  if choice() then choice().qualities[quality] = on or nil end
end

local function isHere(name)
  for _, m in ipairs(LC.Loot.members()) do
    if LC.Text.key(m.name) == LC.Text.key(name) then return true end
  end
  return false
end

-- Without any reserves the addon can't know what is reserved, so it leaves everything alone.
function AutoLoot.takes(item)
  if AutoLoot.keepsAll() then return true end
  local offered = false
  for _, q in ipairs(AutoLoot.QUALITIES) do offered = offered or q.number == item.quality end
  return offered and AutoLoot.sends(item.quality) and #LC.Night.reserves() > 0
    and not LC.LootRules.isReserved(LC.Night.reserves(), item.id) and isHere(choice().name)
end

-- Called when a body opens.
function AutoLoot.run()
  local keeps = AutoLoot.keepsAll()
  if not keeps and not choice() or not LC.Loot.isLooter() then return end
  if not keeps and #LC.Night.reserves() == 0 then
    return LC.Actions.say("Nothing was sent by itself, because this night has no reserves. Paste it again.")
  end
  local queue, sent, failed, refusal = {}, 0, 0, nil
  for _, item in ipairs(LC.Loot.bodyItems()) do
    if AutoLoot.takes(item) then queue[#queue + 1] = item end
  end
  local function step(worked, _, gameSaid)
    refusal = gameSaid or refusal
    if worked then sent = sent + 1 elseif worked == false then failed = failed + 1 end
    local item = table.remove(queue, 1)
    local name = AutoLoot.keepsAll() and LC.Game.nameOf("player") or AutoLoot.person()
    -- One by one, and never after it was turned off or the body was closed.
    if item and name and LC.Loot.isOpen() and AutoLoot.takes(item) then
      return LC.Loot.hand(item, item.slot, name, step)
    end
    if sent + failed == 0 then return end
    local text = ("%d %s went to %s."):format(sent, sent == 1 and "item" or "items",
      keeps and "your bags" or name or "them")
    if failed > 0 then
      text = text .. (" %d did not, and may still be on the body. %s"):format(failed,
        refusal and "The game said: " .. refusal
          or keeps and "Your bags may be full." or "They may be too far away or have full bags.")
      -- The window may be closed, and leaving the body would lose the item.
      print("|cffe8b04aLast Call Raids|r " .. text)
    end
    LC.Actions.say(text)
  end
  step()
end

-- The next group may have other people and other rules.
function AutoLoot.watch()
  if not choice() or LC.Game.inGroup() then return end
  -- Just after logging in the group can look empty for a moment.
  LC.Game.after(10, function()
    if not LC.Game.inGroup() then AutoLoot.sendTo(nil) end
  end)
end
