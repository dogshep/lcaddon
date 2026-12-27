std = "lua51"
max_line_length = 110
allow_defined_top = false
globals = { "LastCallRaidsDB", "SLASH_LASTCALLRAIDS1", "SLASH_LASTCALLRAIDS2", "SlashCmdList" }
read_globals = {
  "C_ChatInfo", "C_PartyInfo", "C_Timer", "ChatFontNormal", "CreateFont", "CreateFrame", "GameTooltip", "GameFontHighlight", "GameFontNormal",
  "GetBuildInfo", "GetLootSlotLink", "GetMasterLootCandidate", "GetNumGroupMembers",
  "GetNumLootItems", "GetRaidRosterInfo", "GetUnitName", "GiveMasterLoot", "InCombatLockdown",
  "IsInGroup", "IsInRaid", "RAID_CLASS_COLORS", "RANDOM_ROLL_RESULT", "SetRaidSubgroup",
  "SwapRaidSubgroup", "UIParent", "UISpecialFrames", "UnitClass", "UnitExists",
  "UnitIsConnected", "UnitIsGroupAssistant", "UnitIsGroupLeader", "date", "issecretvalue", "time",
}
files["tests"] = { allow_defined_top = true, globals = { "_G" } }
