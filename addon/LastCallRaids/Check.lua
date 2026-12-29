-- /lc check: tries out what the addon needs from this version of the game and prints ok or FAILED.
-- Loot is not in the addon yet. These checks show whether it can be built the planned way.
-- What it learns by itself during a raid is in RaidCheck.lua.
local _, LC = ...

local Check = {}
LC.Check = Check

local MOST_LINES = 600

-- Kept in the saved file, which the game writes on /reload and logout, so results can be read later
-- without copying them by hand.
function Check.lines()
  local saved = LC.Night.db()
  saved.check = saved.check or {}
  return saved.check
end

-- quiet: only save it, so the chat stays readable during a raid.
function Check.report(ok, text, quiet)
  local line = (ok and "ok: " or "FAILED: ") .. text
  local lines = Check.lines()
  lines[#lines + 1] = date("%H:%M ") .. line
  if #lines > MOST_LINES then table.remove(lines, 1) end
  if not quiet then print("|cffe8b04aLast Call Raids|r " .. line) end
end
local report = Check.report

function Check.note(text)
  print("|cffe8b04aLast Call Raids|r " .. text)
end
local note = Check.note

local NEEDED = {
  "C_PartyInfo.InviteUnit", "C_PartyInfo.ConvertToRaid", "C_PartyInfo.SetLootMethod",
  "C_ChatInfo.SendChatMessage", "C_ChatInfo.InChatMessagingLockdown",
  "C_PartyInfo.GetLootMethod", "SetRaidSubgroup", "SwapRaidSubgroup",
  "UnitSetRole", "UnitGroupRolesAssigned",
  "GetRaidRosterInfo", "GetUnitName", "GiveMasterLoot", "GetMasterLootCandidate", "GetLootSlotInfo",
  "GetNumLootItems", "GetLootSlotLink", "RANDOM_ROLL_RESULT", "ERR_BAD_PLAYER_NAME_S",
  "ERR_DECLINE_GROUP_S",
  "ERR_ALREADY_IN_GROUP_S", "C_ChatInfo.SendAddonMessage", "C_ChatInfo.RegisterAddonMessagePrefix",
  "C_Container.UseContainerItem", "C_Container.GetContainerItemInfo", "C_Container.GetContainerNumSlots",
  "C_TooltipInfo.GetBagItem", "BIND_TRADE_TIME_REMAINING", "GetTradePlayerItemLink", "InitiateTrade",
}

local function find(path)
  local value = _G
  for part in path:gmatch("[^.]+") do value = type(value) == "table" and value[part] or nil end
  return value
end

-- Whether everyone's full name can be read, and a line that says so.
function Check.names(when)
  local members = LC.Game.members()
  if not members then return false, "names are hidden " .. when end
  local full = 0
  for _, member in ipairs(members) do
    if member.name:find(" ") then full = full + 1 end
  end
  return full == #members, ("%d of %d names have a last name %s"):format(full, #members, when)
end

function Check.chat(when)
  return not LC.Game.chatBlocked(), "addons may use chat " .. when
end

-- "%s rolls %d (%d-%d)" as a pattern, in whatever language the game runs.
function Check.rollPattern(format)
  local pattern = format:gsub("%%%d?%$?s", "\1"):gsub("%%%d?%$?d", "\2")
  pattern = pattern:gsub("[%^%$%(%)%%%.%[%]%*%+%-%?]", "%%%0")
  return "^" .. pattern:gsub("\1", "(.+)"):gsub("\2", "(%%d+)") .. "$"
end

local function start()
  report(true, ("game version %s, %s"):format(tostring(select(4, GetBuildInfo())), date("%Y-%m-%d %H:%M")))
  for _, path in ipairs(NEEDED) do
    if find(path) == nil then report(false, path .. " is missing") end
  end
  report(Check.names("now"))
  report(Check.chat("now"))
  LC.RaidCheck.start()
  note("Now play as usual. The addon tests the rest by itself for 8 hours and saves it without using chat.")
  note("With three people in a raid, type /lc check groups. /lc check copy shows all results.")
end

local function groupOf(name)
  for _, member in ipairs(LC.Game.members() or {}) do
    if member.name == name then return member.group, member.index end
  end
end

-- Moves one person to group 8 and back, then swaps two people and swaps them back. Then it makes someone
-- else the Master Looter, and last the leader, which the loot checks need anyway.
local function groups()
  local members = LC.Game.members() or {}
  if not LC.Game.inRaid() or not LC.Game.canMove() or #members < 2 or LC.Game.inCombat() then
    return note("This needs a raid that you lead, with at least two people, outside a fight.")
  end
  local a, b = members[1], members[2]
  local me = LC.Game.nameOf("player")
  local other = a.name == me and b.name or a.name
  local home, homeB = groupOf(a.name), groupOf(b.name)
  if home == 8 or homeB == 8 then return note("Group 8 has to be empty for this.") end
  local steps = {
    function() LC.Game.moveToGroup(select(2, groupOf(a.name)), 8) end,
    function()
      report(groupOf(a.name) == 8, "move to a group")
      LC.Game.swap(select(2, groupOf(a.name)), (select(2, groupOf(b.name))))
    end,
    function()
      report(groupOf(a.name) == homeB and groupOf(b.name) == 8, "swap two people")
      LC.Game.moveToGroup(select(2, groupOf(a.name)), home)
      LC.Game.moveToGroup(select(2, groupOf(b.name)), homeB)
    end,
    function()
      report(groupOf(a.name) == home and groupOf(b.name) == homeB, "two moves in a row")
      LC.Game.setMasterLooter(other)
    end,
    function()
      report(select(2, LC.Game.masterLooter()) == other, "make someone else the Master Looter")
      LC.Game.setMasterLooter(me)
    end,
    function()
      report(select(2, LC.Game.masterLooter()) == me, "take Master Looter back")
    end,
  }
  for i, step in ipairs(steps) do C_Timer.After((i - 1) * 2, step) end
end

-- Gives the first item that can be given out. Only for testing with something nobody needs.
local function give(name)
  for slot = 1, GetNumLootItems and GetNumLootItems() or 0 do
    for i = 1, 40 do
      local candidate = GetMasterLootCandidate(slot, i)
      if candidate and LC.Text.key(candidate) == LC.Text.key(name) then
        local link = GetLootSlotLink(slot)
        GiveMasterLoot(slot, i)
        return C_Timer.After(2, function()
          report(GetLootSlotLink(slot) ~= link, ("gave %s to %s"):format(link or "an item", name))
        end)
      end
    end
  end
  note("Open a body with Master Looter on first, and type the full name of someone nearby.")
end

function Check.run(rest)
  local what, who = rest:match("^(%S*)%s*(.-)$")
  if what == "groups" then return groups() end
  if what == "give" and who ~= "" then return give(who) end
  if what == "share" then return LC.RaidCheck.share("now") end
  if what == "trade" then return LC.RaidCheck.trade(who) end
  if what == "stop" then return LC.RaidCheck.stop() end
  if what == "copy" then return LC.Window.showText(table.concat(Check.lines(), "\n")) end
  start()
end
