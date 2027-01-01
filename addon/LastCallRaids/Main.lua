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
    LC.LootShare.watch()
    LC.AutoLoot.watch()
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
  if event == "CHAT_MSG_SYSTEM" then
    LC.Actions.heard(message)
    LC.Loot.heard(message)
  elseif GROUP_CHAT[event] then LC.Actions.groupChat(message)
  else refreshSoon() end
end)

local LOOT = {}

function LOOT.LOOT_OPENED()
  LC.Loot.opened()
  if not LC.Loot.isLooter() or not LC.Night.raid() then return end
  local left = 0
  for _, item in ipairs(LC.Loot.bodyItems()) do
    if not LC.AutoLoot.takes(item) then left = left + 1 end
  end
  if left > 0 and LC.Loot.opensItself() then LC.Window.showPage("loot") end
  LC.AutoLoot.run()
end
function LOOT.LOOT_SLOT_CLEARED(slot) LC.Loot.slotCleared(slot) end
function LOOT.LOOT_CLOSED() LC.Loot.closed() end
function LOOT.BAG_UPDATE() LC.Loot.bagsChanged() end
function LOOT.TRADE_SHOW() LC.Trade.opened() end
function LOOT.TRADE_ACCEPT_UPDATE(player, target) LC.Trade.accepted(player, target) end
function LOOT.TRADE_CLOSED() LC.Trade.closed() end
function LOOT.UI_INFO_MESSAGE(_, message)
  if LC.Game.tradeWorked(message) then LC.Trade.done() end
end
function LOOT.UI_ERROR_MESSAGE(_, message)
  if LC.Game.refusesLoot(message) then LC.Loot.refused(message) end
end

local lootEvents = CreateFrame("Frame")
for event in pairs(LOOT) do lootEvents:RegisterEvent(event) end
lootEvents:SetScript("OnEvent", function(_, event, ...)
  LOOT[event](...)
  if event ~= "UI_INFO_MESSAGE" and event ~= "UI_ERROR_MESSAGE" then refreshSoon() end
end)

local SHARED = {}

function SHARED.CHAT_MSG_ADDON(prefix, text, _, sender) LC.LootShare.heard(prefix, text, sender) end
function SHARED.PLAYER_ENTERING_WORLD() LC.LootShare.entered() end
function SHARED.ENCOUNTER_END(_, boss, _, _, won)
  LC.Attendance.fightEnded(boss, won)
  LC.LootShare.fightEnded()
end

local sharedEvents = CreateFrame("Frame")
for event in pairs(SHARED) do sharedEvents:RegisterEvent(event) end
sharedEvents:SetScript("OnEvent", function(_, event, ...) SHARED[event](...) end)
LC.LootShare.start()

local PULL = {}
function PULL.READY_CHECK() LC.ReadyWindow.readyCheck() end
function PULL.PLAYER_REGEN_DISABLED() LC.ReadyWindow.close() end

local pullEvents = CreateFrame("Frame")
for event in pairs(PULL) do pullEvents:RegisterEvent(event) end
pullEvents:SetScript("OnEvent", function(_, event) PULL[event]() end)

SLASH_LASTCALLRAIDS1 = "/lc"
SLASH_LASTCALLRAIDS2 = "/lcr"
SlashCmdList.LASTCALLRAIDS = function(text)
  local command, rest = (text or ""):match("^%s*(%S*)%s*(.-)%s*$")
  if command:lower() == "check" then return LC.Check.run(rest) end
  if command:lower() == "ready" then return LC.ReadyWindow.show() end
  if command:lower() == "ml" then
    LC.Actions.masterLooter(rest ~= "" and rest or LC.Game.nameOf("target") or "")
    return LC.Window.show()
  end
  if command:lower() == "loot" then
    if rest:lower() == "copy" then return LC.Loot.copyLast() end
    if rest:lower() == "test" then LC.Loot.practice() end
    return LC.Window.showPage("loot")
  end
  if command ~= "" then
    print("|cffe8b04aLast Call Raids|r /lc opens the window. /lc check tests the addon in this game version.")
    print("|cffe8b04aLast Call Raids|r /lc ml First Last makes someone the Master Looter.")
    print("|cffe8b04aLast Call Raids|r /lc ready shows who has no flask, food or elixirs.")
    return
  end
  LC.Window.toggle()
end
