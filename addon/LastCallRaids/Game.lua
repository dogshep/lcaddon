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
