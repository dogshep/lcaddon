-- What /lc check learns by itself during a raid: what the game hides in boss fights, how rolls, loot and
-- trades look to an addon, and whether two copies of the addon can talk to each other.
local _, LC = ...

local RaidCheck = {}
LC.RaidCheck = RaidCheck

local HOURS = 8
local PREFIX = "LastCallRaids"
local BAGS = 4
-- A raid has hundreds of rolls and pulls. A few of each say enough.
local MOST_OF_A_KIND = 3

local seen = {}
local answers, lastPing, lastAnswer = {}, nil, {}
local boss
local tradeItem
local tradeOpen = false

local function saved()
  return LC.Night.db()
end

local function listening()
  return (saved().checkUntil or 0) > time()
end

-- Saves up to three results of a kind. Nothing goes to chat, because people are playing meanwhile.
local function log(kind, ok, text)
  local key = kind .. (ok and "+" or "-")
  seen[key] = (seen[key] or 0) + 1
  if seen[key] <= MOST_OF_A_KIND then LC.Check.report(ok, text, true) end
end

local function send(text)
  local sent = C_ChatInfo.SendAddonMessage(PREFIX, text, IsInRaid() and "RAID" or "PARTY")
  -- 0 means sent. Older versions of the game answer true.
  if sent == 0 or sent == true or sent == nil then return true end
  -- 11 is the game's own block, during boss fights and in battlegrounds. Nothing is wrong with the addon.
  return false, sent == 11 and "the game blocks these in boss fights and battlegrounds" or tostring(sent)
end

-- Asks other copies of the addon in the group to answer, and counts them. quiet: only save the result.
function RaidCheck.share(when, quiet)
  if not LC.Game.inGroup() then
    if quiet then return end
    return LC.Check.note("This needs a group with someone else who has the addon.")
  end
  local ping = tostring(time()) .. math.random(1000, 9999)
  lastPing, answers = ping, {}
  local ok, why = send("ping;" .. ping)
  if not ok then
    return LC.Check.report(false, ("the game refused an addon message %s (%s)"):format(when, why), quiet)
  end
  LC.Game.after(3, function()
    if lastPing ~= ping then return end
    local count = 0
    for _ in pairs(answers) do count = count + 1 end
    LC.Check.report(count > 0, ("%d other copies of the addon answered %s"):format(count, when), quiet)
  end)
end

-- Puts one item in the next trade window, as the loot part will do. It never accepts the trade.
function RaidCheck.trade(item)
  local name = item:match("%[(.-)%]") or item
  if name == "" then
    return LC.Check.note("Type /lc check trade and the name of a cheap item in your bags, then open a trade.")
  end
  tradeItem = name:lower()
  LC.Check.note(("Now open a trade. The addon puts %s in it, and you can cancel afterwards."):format(name))
end

local function eachBagItem(run)
  for bag = 0, BAGS do
    for slot = 1, C_Container.GetContainerNumSlots(bag) do
      local info = C_Container.GetContainerItemInfo(bag, slot)
      if info and info.hyperlink and run(bag, slot, info) then return true end
    end
  end
end

local function fillTrade()
  local wanted = tradeItem
  tradeItem = nil
  -- Outside a trade the same call would use or equip the item.
  if not tradeOpen then return end
  local found = eachBagItem(function(bag, slot, info)
    if (info.hyperlink:match("%[(.-)%]") or ""):lower() ~= wanted then return end
    C_Container.UseContainerItem(bag, slot)
    return true
  end)
  if not found then return LC.Check.note("That item is not in your bags.") end
  LC.Game.after(1, function()
    LC.Check.report(GetTradePlayerItemLink(1) ~= nil, "put an item in the trade window")
  end)
end

-- Looks for won items that can still be traded, and how the game writes the time that is left.
local function checkTradeTime()
  if not BIND_TRADE_TIME_REMAINING then return end
  local start = BIND_TRADE_TIME_REMAINING:match("^[^%%]+")
  if not start then return end
  eachBagItem(function(bag, slot, info)
    local tip = C_TooltipInfo.GetBagItem(bag, slot)
    for _, line in ipairs(tip and tip.lines or {}) do
      local text = line.leftText
      if text and not LC.Game.isSecret(text) and text:find(start, 1, true) then
        log("trade time", true, ("%s can still be traded: %s"):format(info.hyperlink, text))
        return true
      end
    end
  end)
end

-- The game may have other rules inside a raid than outside it, so results say where they are from.
local function place()
  local _, kind = IsInInstance()
  return kind == "raid" and "in the raid" or kind == "party" and "in a dungeon" or "outside"
end

-- Battlegrounds hide chat from addons all the time and are full of messages. They say nothing about raids.
local function inPvp()
  local _, kind = IsInInstance()
  return kind == "pvp" or kind == "arena"
end

local function checkAll(kind, when)
  log(kind .. " names", LC.Check.names(when))
  log(kind .. " chat", LC.Check.chat(when))
end

local HEARD = {}

function HEARD.PLAYER_REGEN_DISABLED()
  LC.Game.after(2, function()
    if LC.Game.inCombat() and not boss then
      checkAll("fight " .. place(), "during a normal fight " .. place())
    end
  end)
end

function HEARD.ENCOUNTER_START(_, name)
  boss = LC.Game.isSecret(name) and "a boss" or name
  local this = boss
  LC.Game.after(5, function()
    if boss ~= this then return end
    checkAll(this, "during " .. this)
    RaidCheck.share("during " .. this, true)
  end)
end

function HEARD.ENCOUNTER_END()
  local this = boss or "a boss"
  boss = nil
  checkAll("after " .. this, "right after " .. this)
  LC.Game.after(5, function() RaidCheck.share("after " .. this, true) end)
end

function HEARD.CHAT_MSG_SYSTEM(message)
  local when = boss and "in a boss fight" or place()
  if LC.Game.isSecret(message) then
    return log("system " .. when, false, "system messages are hidden " .. when)
  end
  if not RANDOM_ROLL_RESULT then return end
  local name, roll, low, high = message:match(LC.Check.rollPattern(RANDOM_ROLL_RESULT))
  if name then
    log("roll " .. when, name:find(" ") ~= nil,
      ("read a roll by %s: %s (%s to %s) %s"):format(name, roll, low, high, when))
  end
end

function HEARD.LOOT_OPENED()
  local on, looter = LC.Game.masterLooter()
  if not on or looter ~= LC.Game.nameOf("player") then return end
  local items = GetNumLootItems()
  for slot = 1, items do
    local count = 0
    for i = 1, 40 do
      local name = GetMasterLootCandidate(slot, i)
      if name and not LC.Game.isSecret(name) then count = count + 1 end
    end
    if count > 0 then
      return log("loot", true, ("%s can go to %d people"):format(tostring(GetLootSlotLink(slot)), count))
    end
  end
  log("loot", false,
    ("none of the %d things on this body can be given out. That is normal for common items"):format(items))
end

function HEARD.LOOT_CLOSED()
  LC.Game.after(2, checkTradeTime)
end

-- The game says so when it stops an addon from doing something.
local function blocked(addon, what)
  if addon == PREFIX then log("blocked", false, "the game blocked " .. tostring(what)) end
end
HEARD.ADDON_ACTION_BLOCKED = blocked
HEARD.ADDON_ACTION_FORBIDDEN = blocked

-- These work without /lc check, so one officer's check can find the others' copies.
local ALWAYS = {}

function ALWAYS.CHAT_MSG_ADDON(prefix, text, _, sender)
  if LC.Game.isSecret(prefix) or prefix ~= PREFIX then return end
  if LC.Game.isSecret(text) or LC.Game.isSecret(sender) then return end
  local kind, ping = text:match("^(%a+);(%d+)$")
  if kind == "pong" and ping == lastPing then
    answers[sender] = true
  elseif kind == "ping" and ping ~= lastPing and (lastAnswer[sender] or 0) < time() - 2 then
    lastAnswer[sender] = time()
    send("pong;" .. ping)
  end
end

function ALWAYS.TRADE_SHOW()
  tradeOpen = true
  if tradeItem then LC.Game.after(0.5, fillTrade) end
end

function ALWAYS.TRADE_CLOSED()
  tradeOpen = false
end

function RaidCheck.start()
  saved().checkUntil = time() + HOURS * 3600
  seen = {}
end

function RaidCheck.stop()
  saved().checkUntil = nil
  LC.Check.note("The addon stopped testing. /reload saves the results.")
end

local events = CreateFrame("Frame")
for event in pairs(HEARD) do events:RegisterEvent(event) end
for event in pairs(ALWAYS) do events:RegisterEvent(event) end
events:SetScript("OnEvent", function(_, event, ...)
  if ALWAYS[event] then return ALWAYS[event](...) end
  if not listening() or inPvp() then return end
  -- A value the game hides can break any of these, and that is a result too.
  local ok, why = pcall(HEARD[event], ...)
  if not ok then log("error " .. event, false, event .. ": " .. tostring(why)) end
end)
C_ChatInfo.RegisterAddonMessagePrefix(PREFIX)
