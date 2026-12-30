-- Commands, and keeping the lists up to date.
local _, LC = ...

local queued = false

-- Twenty people joining cause twenty events, so the list is redrawn at most once a second.
local function refreshSoon()
  if queued then return end
  queued = true
  LC.Game.after(0.5, function()
    queued = false
    LC.Night.watchLeavers()
    LC.Window.refresh()
  end)
end
LC.onChange = function() LC.Window.refresh() end

local events = CreateFrame("Frame")
events:RegisterEvent("GROUP_ROSTER_UPDATE")
events:RegisterEvent("PLAYER_REGEN_ENABLED")
events:RegisterEvent("PARTY_LOOT_METHOD_CHANGED")
events:RegisterEvent("CHAT_MSG_SYSTEM")
-- The leader's own lines arrive as events of their own.
local GROUP_CHAT = {
  CHAT_MSG_RAID = true, CHAT_MSG_RAID_LEADER = true, CHAT_MSG_PARTY = true, CHAT_MSG_PARTY_LEADER = true,
}
for event in pairs(GROUP_CHAT) do events:RegisterEvent(event) end
-- Asking for an event that a game version lacks is an error, and the addon can do without this one.
pcall(events.RegisterEvent, events, "PLAYER_ROLES_ASSIGNED")
events:SetScript("OnEvent", function(_, event, message)
  if event == "CHAT_MSG_SYSTEM" then LC.Actions.heard(message)
  elseif GROUP_CHAT[event] then LC.Actions.groupChat(message)
  else refreshSoon() end
end)

SLASH_LASTCALLRAIDS1 = "/lc"
SLASH_LASTCALLRAIDS2 = "/lcr"
SlashCmdList.LASTCALLRAIDS = function(text)
  local command, rest = (text or ""):match("^%s*(%S*)%s*(.-)%s*$")
  if command:lower() == "check" then return LC.Check.run(rest) end
  if command:lower() == "ml" then
    LC.Actions.masterLooter(rest ~= "" and rest or LC.Game.nameOf("target") or "")
    return LC.Window.show()
  end
  if command ~= "" then
    print("|cffe8b04aLast Call Raids|r /lc opens the window. /lc check tests the addon in this game version.")
    print("|cffe8b04aLast Call Raids|r /lc ml First Last makes someone the Master Looter.")
    return
  end
  LC.Window.toggle()
end
