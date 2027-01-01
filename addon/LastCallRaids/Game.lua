-- Every call to the game that the raid page needs. When a patch changes something, fix it here.
local _, LC = ...

local Game = {}
LC.Game = Game

-- The game hides some values from addons during fights, and comparing one is an error.
function Game.isSecret(value)
  return issecretvalue ~= nil and issecretvalue(value) or false
end

function Game.after(seconds, run)
  C_Timer.After(seconds, run)
end

function Game.inCombat()
  return InCombatLockdown()
end

function Game.inRaid()
  return IsInRaid()
end

function Game.inGroup()
  return IsInGroup()
end

function Game.isLeader()
  return UnitIsGroupLeader("player")
end

function Game.canMove()
  return IsInRaid() and (UnitIsGroupLeader("player") or UnitIsGroupAssistant("player"))
end

function Game.canSetRoles()
  return IsInGroup() and (UnitIsGroupLeader("player") or UnitIsGroupAssistant("player"))
end

local function unitOf(member)
  if IsInRaid() then return "raid" .. member.index end
  return member.index == 1 and "player" or "party" .. (member.index - 1)
end

-- TANK, HEALER, DAMAGER or NONE, or nil when the game hides it.
function Game.roleOf(member)
  local role = UnitGroupRolesAssigned(unitOf(member))
  if role and not Game.isSecret(role) then return role end
end

function Game.setRole(member, role)
  UnitSetRole(unitOf(member), role)
end

-- WoW Forever puts the last name after the first, with a space. Some calls leave it out.
function Game.nameOf(unit)
  local name = GetUnitName(unit, true)
  if name and not Game.isSecret(name) then return name end
end

-- Everyone in the group, the player included, or nil when the game hides the names.
function Game.members()
  local members = {}
  if IsInRaid() then
    for index = 1, GetNumGroupMembers() do
      local name, _, group, _, _, class, _, online = GetRaidRosterInfo(index)
      if Game.isSecret(name) or Game.isSecret(group) then return nil end
      if name then
        members[#members + 1] =
          { index = index, name = name, group = group, class = class, online = online }
      end
    end
    return members
  end
  local units = { "player" }
  if IsInGroup() then
    for i = 1, GetNumGroupMembers() - 1 do units[#units + 1] = "party" .. i end
  end
  for i, unit in ipairs(units) do
    local name = Game.nameOf(unit)
    if UnitExists(unit) and not name then return nil end
    if name then
      local _, class = UnitClass(unit)
      members[#members + 1] =
        { index = i, name = name, group = 1, class = class, online = UnitIsConnected(unit) }
    end
  end
  return members
end

-- A raid member's buffs, each { spell, name, left } with the seconds left, or nil and why not.
local function readBuffs(unit)
  local buffs = {}
  for i = 1, 60 do
    local name, spell, ends
    if C_UnitAuras and C_UnitAuras.GetAuraDataByIndex then
      local aura = C_UnitAuras.GetAuraDataByIndex(unit, i, "HELPFUL")
      if not aura then break end
      name, spell, ends = aura.name, aura.spellId, aura.expirationTime
    else
      local _
      name, _, _, _, _, ends, _, _, _, spell = UnitBuff(unit, i)
      if not name then break end
    end
    if Game.isSecret(spell) or Game.isSecret(name) or Game.isSecret(ends) then return nil end
    -- A buff that never ends says 0.
    local left = ends and ends > 0 and ends - GetTime() or nil
    buffs[#buffs + 1] = { spell = spell, name = name, left = left }
  end
  return buffs
end

function Game.buffs(member)
  local unit = unitOf(member)
  if not UnitIsConnected(unit) then return nil, "offline" end
  if not UnitIsVisible(unit) then return nil, "too far away" end
  -- Reading a value the game hides can be an error.
  local ok, buffs = pcall(readBuffs, unit)
  if not ok or not buffs then return nil, "the game hides their buffs" end
  return buffs
end

function Game.invite(name)
  C_PartyInfo.InviteUnit(name)
end

function Game.makeRaid()
  C_PartyInfo.ConvertToRaid()
end

function Game.moveToGroup(index, group)
  SetRaidSubgroup(index, group)
end

function Game.swap(index, other)
  SwapRaidSubgroup(index, other)
end

-- The game stops addons from using chat at times, reportedly in some fights and instances.
function Game.chatBlocked()
  return C_ChatInfo.InChatMessagingLockdown ~= nil and C_ChatInfo.InChatMessagingLockdown() or false
end

function Game.say(text)
  C_ChatInfo.SendChatMessage(text, IsInRaid() and "RAID" or "PARTY")
end

-- Messages between copies of the addon. Nobody sees them in chat.
function Game.listenHidden(prefix)
  C_ChatInfo.RegisterAddonMessagePrefix(prefix)
end

-- Returns whether the game took it. During boss fights it refuses.
function Game.sendHidden(prefix, text)
  if Game.chatBlocked() then return false end
  local sent = C_ChatInfo.SendAddonMessage(prefix, text, IsInRaid() and "RAID" or "PARTY")
  -- 0 means sent. Older versions of the game answer true or nothing.
  return sent == 0 or sent == true or sent == nil
end

local MASTER_LOOTER = 2

-- True when Master Looter is on, and the full name of the person who has it.
function Game.masterLooter()
  local method, partyIndex = C_PartyInfo.GetLootMethod()
  if Game.isSecret(method) or method ~= MASTER_LOOTER then return false end
  if IsInRaid() then
    for index = 1, GetNumGroupMembers() do
      local name, _, _, _, _, _, _, _, _, _, hasIt = GetRaidRosterInfo(index)
      if Game.isSecret(name) or Game.isSecret(hasIt) then return true end
      if hasIt then return true, name end
    end
    return true
  end
  return true, partyIndex and Game.nameOf(partyIndex == 0 and "player" or "party" .. partyIndex)
end

-- The full name of who sent a hidden message, and whether loot from them counts: only the Master Looter,
-- the leader and assistants. The game may add the realm to the name.
function Game.lootSender(sender)
  local key = LC.Text.key
  local plain = key((sender:gsub("%-.*$", "")))
  local found
  for _, m in ipairs(Game.members() or {}) do
    if key(m.name) == key(sender) then found = m break end
    if key((m.name:gsub("%-.*$", ""))) == plain then found = m end
  end
  if not found then return sender, false end
  local unit = unitOf(found)
  local on, looter = Game.masterLooter()
  local trusted = UnitIsGroupLeader(unit) or UnitIsGroupAssistant(unit)
    or on and looter ~= nil and key(looter) == key(found.name)
  return found.name, trusted and true or false
end

-- The game's menus only offer Master Looter to the leader, but this call takes anyone in the group.
function Game.setMasterLooter(name)
  C_PartyInfo.SetLootMethod(MASTER_LOOTER, name)
end

local ANSWERS = {
  ERR_BAD_PLAYER_NAME_S = "not online",
  ERR_DECLINE_GROUP_S = "declined",
  ERR_ALREADY_IN_GROUP_S = "in a group",
}

-- What a system message says about an invited person, or nil when it is about something else.
function Game.inviteAnswer(message, name)
  if Game.isSecret(message) then return nil end
  for global, meaning in pairs(ANSWERS) do
    local pattern = _G[global]
    if pattern and message == pattern:format(name) then return meaning, global end
  end
end

-- "%s rolls %d (%d-%d)" as a pattern, in whatever language the game runs.
function Game.rollPattern(format)
  local pattern = format:gsub("%%%d?%$?s", "\1"):gsub("%%%d?%$?d", "\2")
  pattern = pattern:gsub("[%^%$%(%)%%%.%[%]%*%+%-%?]", "%%%0")
  return "^" .. pattern:gsub("\1", "(.+)"):gsub("\2", "(%%d+)") .. "$"
end

-- Who rolled what, from a system message, or nil when it is about something else or hidden.
function Game.rollIn(message)
  if Game.isSecret(message) or not message or not RANDOM_ROLL_RESULT then return end
  local name, roll, low, high = message:match(Game.rollPattern(RANDOM_ROLL_RESULT))
  if name then return { name = name, roll = tonumber(roll), low = tonumber(low), high = tonumber(high) } end
end

local MOST_IN_RAID = 40

local QUALITY = { ["1eff00"] = 2, ["0070dd"] = 3, a335ee = 4, ff8000 = 5 }

-- The color of a link tells the quality: "|cffa335ee" or, in newer versions, "|cnIQ4:". nil if neither.
local function qualityOf(link)
  return tonumber(link:match("|cnIQ(%d)")) or QUALITY[(link:match("|c%x%x(%x%x%x%x%x%x)") or ""):lower()]
end

local function itemOf(link)
  local id = link and not Game.isSecret(link) and tonumber(link:match("item:(%d+)"))
  if id then
    return { id = id, link = link, name = link:match("%[(.-)%]") or "", quality = qualityOf(link) }
  end
end

-- Name and link of an item number. The game may need a moment before it knows them, and answers nil first.
function Game.itemInfo(id)
  if not C_Item or not C_Item.GetItemInfo then return end
  local name, link = C_Item.GetItemInfo(id)
  if name and not Game.isSecret(name) then return name, link end
end

-- The items on the open body that the Master Looter can hand out, each with its slot.
function Game.lootItems()
  local items = {}
  for slot = 1, GetNumLootItems() or 0 do
    local item = itemOf(GetLootSlotLink(slot))
    if item then
      for i = 1, MOST_IN_RAID do
        if GetMasterLootCandidate(slot, i) then
          item.slot = slot
          items[#items + 1] = item
          break
        end
      end
    end
  end
  return items
end

function Game.slotHolds(slot, id)
  local item = itemOf(GetLootSlotLink(slot))
  return item ~= nil and item.id == id
end

-- Returns false when the game does not list this person for the item, such as when they are too far away.
function Game.giveLoot(slot, name)
  local key, byFirst, sameFirst = LC.Text.key, nil, 0
  for i = 1, MOST_IN_RAID do
    local candidate = GetMasterLootCandidate(slot, i)
    if candidate and not Game.isSecret(candidate) then
      if key(candidate) == key(name) then
        GiveMasterLoot(slot, i)
        return true
      end
      if key(candidate) == key(LC.Text.firstName(name)) then byFirst, sameFirst = i, sameFirst + 1 end
    end
  end
  if sameFirst ~= 1 then return false end
  GiveMasterLoot(slot, byFirst)
  return true
end

local LAST_BAG = 4

-- "1 |4hour:hrs; 50 min" is how the game writes one or many.
local function plainTime(text)
  return (text:gsub("(%d+) |4([^:;]*):([^;]*);", function(n, one, many)
    return n .. " " .. (n == "1" and one or many)
  end))
end

local function timeLeft(bag, slot)
  local before, after = (BIND_TRADE_TIME_REMAINING or ""):match("^(.-)%%s(.*)$")
  local tip = before and C_TooltipInfo.GetBagItem(bag, slot)
  for _, line in ipairs(tip and tip.lines or {}) do
    local text = line.leftText
    if text and not Game.isSecret(text) and text:sub(1, #before) == before then
      local rest = text:sub(#before + 1)
      if after ~= "" and rest:sub(-#after) == after then rest = rest:sub(1, -#after - 1) end
      return LC.Text.tidy((plainTime(rest):gsub("%s*%(.-%)%.?$", "")))
    end
  end
end

-- The items in the player's bags that can still be traded to people who were at the kill. dropped: item
-- numbers that were on a body, because items that don't bind when looted have no time limit to know them by.
function Game.tradeableItems(dropped)
  local items = {}
  for bag = 0, LAST_BAG do
    for slot = 1, C_Container.GetContainerNumSlots(bag) do
      local info = C_Container.GetContainerItemInfo(bag, slot)
      local item = info and itemOf(info.hyperlink)
      local left = item and timeLeft(bag, slot)
      if item and not left and dropped[item.id] and not info.isBound then left = "no time limit" end
      if left then
        item.bag, item.bagSlot, item.left = bag, slot, left
        items[#items + 1] = item
      end
    end
  end
  return items
end

-- Only call this while a trade is open. Otherwise the game would use or equip the item.
function Game.putInTrade(item)
  C_Container.UseContainerItem(item.bag, item.bagSlot)
end

Game.TRADE_SLOTS = 6

-- How many of each item number the player has put in the trade window.
function Game.itemsInTrade()
  local count = {}
  for i = 1, Game.TRADE_SLOTS do
    local item = itemOf(GetTradePlayerItemLink(i))
    if item then count[item.id] = (count[item.id] or 0) + 1 end
  end
  return count
end

function Game.tradePartner()
  return Game.nameOf("NPC")
end

function Game.openTrade(member)
  InitiateTrade(unitOf(member))
end

function Game.tradeWorked(message)
  return ERR_TRADE_COMPLETE ~= nil and not Game.isSecret(message) and message == ERR_TRADE_COMPLETE
end

-- Whether a red error is about loot that can't be handed over. Others, such as "Not enough rage", are not.
function Game.refusesLoot(message)
  if message == nil or Game.isSecret(message) then return false end
  return message == ERR_LOOT_MASTER_UNIQUE_ITEM or message == ERR_LOOT_MASTER_INV_FULL
    or message == ERR_LOOT_MASTER_OTHER or message == ERR_ITEM_MAX_COUNT or message == ERR_INV_FULL
end

-- The version in the .toc file, such as "v0.7.2".
function Game.version()
  local version = C_AddOns and C_AddOns.GetAddOnMetadata("LastCallRaids", "Version")
  return version and "v" .. version or ""
end

function Game.hasGargul()
  return C_AddOns ~= nil and C_AddOns.IsAddOnLoaded("Gargul") and true or false
end
