std = "lua51"
max_line_length = 110
allow_defined_top = false
globals = { "LastCallRaidsDB", "SLASH_LASTCALLRAIDS1", "SLASH_LASTCALLRAIDS2", "SlashCmdList" }
read_globals = {
  "BIND_TRADE_TIME_REMAINING", "C_AddOns", "C_ChatInfo", "C_Container", "C_Item", "C_PartyInfo", "C_TooltipInfo", "C_Timer", "C_UnitAuras", "GetTime", "UnitBuff", "UnitIsVisible", "ChatFontNormal", "CreateFont", "CreateFrame", "GameTooltip", "GameFontHighlight", "GameFontNormal", "ERR_TRADE_COMPLETE",
  "ERR_INV_FULL", "ERR_ITEM_MAX_COUNT", "ERR_LOOT_MASTER_INV_FULL", "ERR_LOOT_MASTER_OTHER",
  "ERR_LOOT_MASTER_UNIQUE_ITEM",
  "GetBuildInfo", "GetLootSlotLink", "GetMasterLootCandidate", "GetNumGroupMembers",
  "GetNumLootItems", "GetRaidRosterInfo", "GetTradePlayerItemLink", "GetUnitName", "GiveMasterLoot", "InCombatLockdown", "InitiateTrade",
  "IsInGroup", "IsInInstance", "IsInRaid", "RAID_CLASS_COLORS", "RANDOM_ROLL_RESULT", "SetRaidSubgroup",
  "SwapRaidSubgroup", "UIParent", "UISpecialFrames", "UnitClass", "UnitExists", "UnitGroupRolesAssigned",
  "UnitIsConnected", "UnitIsGroupAssistant", "UnitIsGroupLeader", "UnitSetRole", "date", "issecretvalue", "time",
}
files["tests"] = { allow_defined_top = true, globals = { "_G" } }
-- Written from the game data, one line per group.
files["LastCallRaids/Consumes.lua"] = { max_line_length = false }
