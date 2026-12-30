-- Gives every copy of the addon in the raid the same awards, so anyone can copy the loot.
-- The messages are described in specs/004-in-game-addon/contracts/loot-sharing.md.
local _, LC = ...

local Share = {}
LC.LootShare = Share

local PREFIX = "LCRLoot"
local LONGEST = 255
-- The game drops messages that come faster.
local SEND_EVERY = 1.1
local TRY_AGAIN = 3
-- About ten minutes, longer than any boss fight.
local MOST_TRIES = 200
local REMIND_DAYS = 7

-- Messages to send, and what waits in case another copy sends it first.
local queue, waiting = {}, {}
local sending, tries = false, 0
local grouped = false

local function saved()
  return LC.Night.db()
end

local function soon(from, to, run)
  LC.Game.after(from + math.random() * (to - from), run)
end

local function clean(text)
  return (text:gsub("[;|\r\n]", " "))
end

local function awardText(a)
  return table.concat({
    "award", a.night, a.raid, a.id, a.time, a.item, clean(a.winner), a.off and 1 or 0,
  }, ";")
end

local function undoneText(night, raid, id)
  return table.concat({ "undone", night, raid, id }, ";")
end

local function codeOf(id)
  return id:match("^(.+)%-%d+$")
end

-- Everything this copy knows of one raid, as messages by loot master's code.
local function facts(night, raid)
  local byCode = {}
  local function add(id, text)
    local code = codeOf(id)
    if not code then return end
    byCode[code] = byCode[code] or {}
    table.insert(byCode[code], text)
  end
  for _, a in ipairs(saved().awards) do
    if a.night == night and a.raid == raid then
      add(a.id, awardText(a))
      if a.undone then add(a.id, undoneText(night, raid, a.id)) end
    end
  end
  for id, u in pairs(saved().undone) do
    if u.night == night and u.raid == raid then add(id, undoneText(night, raid, id)) end
  end
  return byCode
end

local function pump()
  if not queue[1] or not LC.Game.inGroup() then
    queue, sending = {}, false
    return
  end
  local text = queue[1]
  if LC.Game.sendHidden(PREFIX, text) then
    -- Sending can call back at once, so only the message that was sent is removed.
    if queue[1] == text then table.remove(queue, 1) end
    tries = 0
    return LC.Game.after(SEND_EVERY, pump)
  end
  tries = tries + 1
  if tries >= MOST_TRIES then queue, tries = {}, 0 end
  LC.Game.after(TRY_AGAIN, pump)
end

local function send(text)
  if #text > LONGEST or not LC.Game.inGroup() then return end
  queue[#queue + 1] = text
  if sending then return end
  sending, tries = true, 0
  pump()
end

local function raidKey(night, raid)
  return night .. ";" .. raid
end

-- The same award again changes nothing, and an award that was taken back stays so in any order.
local function learnAward(night, raid, f, sender)
  local id, at, item = f[4], tonumber(f[5]), tonumber(f[6])
  if not (id and codeOf(id) and at and item and f[7] and f[7] ~= "") then return end
  for _, a in ipairs(saved().awards) do if a.id == id then return end end
  local taken = saved().undone[id]
  saved().undone[id] = nil
  local award = {
    id = id, time = at, item = item, winner = f[7], off = f[8] == "1", night = night, raid = raid,
    undone = taken and true or nil, from = sender,
  }
  -- Awards stay in the order in which they were made.
  local list, place = saved().awards, #saved().awards + 1
  while place > 1 and list[place - 1].time > at do place = place - 1 end
  table.insert(list, place, award)
  return true
end

local function learnUndone(night, raid, id)
  if not id or not codeOf(id) then return end
  for _, a in ipairs(saved().awards) do
    if a.id == id then
      local new = not a.undone
      a.undone = true
      return new
    end
  end
  if saved().undone[id] then return end
  saved().undone[id] = { night = night, raid = raid, time = time() }
  return true
end

-- Someone said how much they hold. If this copy holds more, it sends that after a moment, except for what
-- another copy sent first.
local function answer(night, raid, list)
  local theirs = {}
  for code, count in (list or ""):gmatch("([^,:]+):(%d+)") do theirs[code] = tonumber(count) end
  local texts = {}
  for code, known in pairs(facts(night, raid)) do
    if #known > (theirs[code] or 0) then
      for _, text in ipairs(known) do texts[#texts + 1] = text end
    end
  end
  if #texts == 0 then return end
  if not saved().uncopied[raidKey(night, raid)] then
    texts[#texts + 1] = table.concat({ "copied", night, raid }, ";")
  end
  for _, text in ipairs(texts) do waiting[text] = true end
  soon(1, 6, function()
    for _, text in ipairs(texts) do
      if waiting[text] then
        waiting[text] = nil
        send(text)
      end
    end
  end)
end

local function forget(text)
  waiting[text] = nil
  -- The first one may be on its way already, and sending it twice does no harm.
  for i = #queue, 2, -1 do if queue[i] == text then table.remove(queue, i) end end
end

function Share.heard(prefix, text, sender)
  local Game = LC.Game
  if Game.isSecret(prefix) or prefix ~= PREFIX then return end
  if Game.isSecret(text) or Game.isSecret(sender) then return end
  local name, trusted = Game.lootSender(sender)
  if not trusted or LC.Text.key(name) == LC.Text.key(Game.nameOf("player") or "") then return end
  local f = {}
  for field in (text .. ";"):gmatch("([^;]*);") do f[#f + 1] = field end
  local kind, night, raid = f[1], f[2], tonumber(f[3])
  if not night or night == "" or not raid then return end
  local new
  if kind == "award" then
    forget(text)
    new = learnAward(night, raid, f, name)
  elseif kind == "undone" then
    forget(text)
    new = learnUndone(night, raid, f[4])
  elseif kind == "have" then answer(night, raid, f[4])
  elseif kind == "copied" then
    forget(text)
    saved().uncopied[raidKey(night, raid)] = nil
  end
  if new then
    saved().uncopied[raidKey(night, raid)] = time()
    LC.onChange()
  end
end

-- Tells the others how much this copy holds, so they can send what is missing.
function Share.ask()
  local night, raid = LC.Night.current(), LC.Night.raid()
  if not raid then return end
  local counts = {}
  for code, known in pairs(facts(night.id, raid.number)) do counts[#counts + 1] = code .. ":" .. #known end
  table.sort(counts)
  send(table.concat({ "have", night.id, raid.number, table.concat(counts, ",") }, ";"))
end

function Share.awarded(a)
  if not a.night or not a.raid then return end
  saved().uncopied[raidKey(a.night, a.raid)] = time()
  send(awardText(a))
end

function Share.takenBack(a)
  if not a.night or not a.raid then return end
  saved().uncopied[raidKey(a.night, a.raid)] = time()
  send(undoneText(a.night, a.raid, a.id))
end

function Share.copied(night, raid)
  saved().uncopied[raidKey(night, raid)] = nil
  send(table.concat({ "copied", night, raid }, ";"))
end

function Share.isCopied(night, raid)
  return not saved().uncopied[raidKey(night, raid)]
end

-- The newest raid with loot that nobody copied, or nil.
function Share.uncopied()
  local newest
  for key, at in pairs(saved().uncopied) do
    local night, raid = key:match("^(.*);(%d+)$")
    if time() - at < REMIND_DAYS * 24 * 3600 and (not newest or at > newest.at) then
      newest = { night = night, raid = tonumber(raid), at = at }
    end
  end
  return newest
end

function Share.remind()
  if LC.Game.inGroup() or not Share.uncopied() then return end
  print("|cffe8b04aLast Call Raids|r Nobody has copied the loot of your last raid yet. "
    .. "Type /lc loot copy, and paste it on the night's page in the planner.")
end

local function askSoon()
  soon(4, 14, Share.ask)
end

-- Called when the group changes. Just after logging in the group can look empty for a moment.
function Share.watch()
  local now = LC.Game.inGroup() and true or false
  if now == grouped then return end
  grouped = now
  if now then return askSoon() end
  LC.Game.after(3, function() if not grouped then Share.remind() end end)
end

-- Logging in, reloading and every loading screen, where messages may have been missed.
local loggedIn = false
function Share.entered()
  if LC.Game.inGroup() then
    grouped = true
    askSoon()
  elseif not loggedIn then
    LC.Game.after(10, Share.remind)
  end
  loggedIn = true
end

Share.fightEnded = askSoon

function Share.start()
  LC.Game.listenHidden(PREFIX)
end
