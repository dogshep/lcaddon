-- Rolling out items, awarding them, and the list of who got what. Talks to the game only through LC.Game.
local _, LC = ...

local Loot = {}
LC.Loot = Loot

local ROLL_SECONDS, WARN_AT = 20, 5
-- After a boss the game blocks chat for a moment.
local MOST_WAIT = 30
local GIVE_WAIT = 3
local KEEP_DAYS = 60
local HELD_HOURS = 8

local bodyOpen = false
local cleared = {}
local bags, bagsChanged = {}, true
local giving = false
-- What the game said when it refused to hand out the item, such as that they already have one.
local refusal

local function say(text)
  LC.Actions.say(text)
end

local function saved()
  return LC.Night.db()
end

local function me()
  return LC.Game.nameOf("player") or ""
end

local function isMe(name)
  return LC.Text.key(name) == LC.Text.key(me())
end

function Loot.isLooter()
  local on, name = LC.Game.masterLooter()
  return on and name ~= nil and isMe(name)
end

-- Until somebody chooses, the page stays out of Gargul's way.
function Loot.opensItself()
  local choice = saved().loot.open
  if choice == nil then return not LC.Game.hasGargul() end
  return choice
end

function Loot.setOpensItself(on)
  saved().loot.open = on
end

-- One code for each login, so two people's awards never get the same id.
local code
local function newId()
  if not code then
    code = ""
    for _ = 1, 6 do code = code .. string.char(math.random(97, 122)) end
  end
  saved().awardCount = (saved().awardCount or 0) + 1
  return code .. "-" .. saved().awardCount
end

-- Awards from other copies only carry the item's number, because every game knows the name.
local function named(a)
  if not a.link then
    a.name, a.link = LC.Game.itemInfo(a.item)
    if not a.link then
      return setmetatable({ name = "", link = "Item " .. a.item }, { __index = a })
    end
  end
  return a
end

-- The awards of the chosen raid, oldest first.
function Loot.awards()
  local night, raid, result = LC.Night.current(), LC.Night.raid(), {}
  for _, a in ipairs(saved().awards) do
    if night and raid and a.night == night.id and a.raid == raid.number then
      result[#result + 1] = named(a)
    end
  end
  return result
end

-- Whether an awarded item is still in the player's bags for all the addon knows. Nothing can be traded for
-- this long, and next week the same item may drop again.
local function isHeld(a)
  return a.held and not a.traded and not a.undone and time() - a.time < HELD_HOURS * 3600
end

-- What the player still has to trade, from any night.
function Loot.toTrade(name)
  local result = {}
  for _, a in ipairs(saved().awards) do
    if isHeld(a) and a.winner ~= LC.LootText.DISENCHANTED and not isMe(a.winner)
      and (not name or LC.Text.key(a.winner) == LC.Text.key(name)) then
      result[#result + 1] = a
    end
  end
  return result
end

function Loot.bagItems()
  if bagsChanged then
    for id, at in pairs(saved().dropped) do
      if time() - at > HELD_HOURS * 3600 then saved().dropped[id] = nil end
    end
    bags, bagsChanged = LC.Game.tradeableItems(saved().dropped), false
    -- What dropped first runs out first.
    for i, item in ipairs(bags) do item.place = i end
    table.sort(bags, function(a, b)
      local x, y = saved().dropped[a.id] or math.huge, saved().dropped[b.id] or math.huge
      if x ~= y then return x < y end
      return a.place < b.place
    end)
  end
  return bags
end

function Loot.bagsChanged()
  bagsChanged = true
end

-- The items in the bags that nobody has got yet. A copy that was awarded waits for its trade, or stays.
function Loot.freeBagItems()
  local taken, free = {}, {}
  for _, a in ipairs(saved().awards) do
    if isHeld(a) then taken[a.item] = (taken[a.item] or 0) + 1 end
  end
  for _, item in ipairs(Loot.bagItems()) do
    if (taken[item.id] or 0) > 0 then taken[item.id] = taken[item.id] - 1
    else free[#free + 1] = item end
  end
  return free
end

function Loot.isOpen()
  return bodyOpen
end

function Loot.bodyItems()
  return bodyOpen and LC.Game.lootItems() or {}
end

function Loot.opened()
  bodyOpen, cleared = true, {}
  if not Loot.isLooter() then return end
  for _, item in ipairs(LC.Game.lootItems()) do
    saved().dropped[item.id] = saved().dropped[item.id] or time()
  end
end

function Loot.closed()
  bodyOpen, bagsChanged = false, true
end

function Loot.slotCleared(slot)
  cleared[slot] = true
end

function Loot.refused(message)
  if giving then refusal = message end
end

-- Rolls. session: { item, allowed, rolls, state, left }, where state is waiting, open or closed.
local session

function Loot.session()
  return session
end

local function tell(item, text)
  if item.practice or LC.Game.chatBlocked() then return end
  LC.Game.say(text)
end

local function announcement(item, allowed)
  if allowed then
    return ("Roll for %s: only %s. Type /roll, %d seconds."):format(
      item.link, table.concat(allowed, ", "), ROLL_SECONDS)
  end
  return ("Roll for %s: /roll for main spec, /roll 99 for off-spec. %d seconds."):format(
    item.link, ROLL_SECONDS)
end

function Loot.members()
  return LC.Game.members() or {}
end

-- allowed: names that may roll, for a tie. nil lets the reservers roll, or everyone if there are none.
function Loot.startRoll(item, allowed)
  local Game = LC.Game
  if giving or session and session.state ~= "closed" then return end
  if not item.practice and not Game.inGroup() then return say("Rolls need a group.") end
  if not allowed and not item.practice then
    local names = {}
    for i, member in ipairs(LC.Night.reservers(item.id, Loot.members())) do names[i] = member.name end
    allowed = #names > 0 and names or nil
  end
  local mine = { item = item, allowed = allowed, rolls = {}, state = "waiting", left = ROLL_SECONDS }
  session = mine
  local waited = 0
  local function turn()
    if session ~= mine or mine.state == "closed" then return end
    if mine.state == "waiting" then
      if not item.practice and Game.chatBlocked() then
        waited = waited + 1
        if waited > MOST_WAIT then
          session = nil
          return say("The game does not let addons use chat now. Start the roll again in a moment.")
        end
        say("Waiting until the game allows chat again…")
        return Game.after(1, turn)
      end
      local lines = LC.Jobs.wrap(announcement(item, allowed))
      for _, line in ipairs(lines) do tell(item, line) end
      mine.state = "open"
      say("")
      return Game.after(1, turn)
    end
    mine.left = mine.left - 1
    if mine.left == WARN_AT then tell(item, ("%d seconds left."):format(WARN_AT)) end
    if mine.left <= 0 then
      mine.state = "closed"
      tell(item, "Rolls are closed.")
      return say("Rolls are closed. Pick who gets it.")
    end
    say("")
    Game.after(1, turn)
  end
  turn()
end

-- Ends a roll early and keeps the rolls so far.
function Loot.stopRoll()
  if not session then return end
  if session.state == "waiting" then session = nil
  else
    if session.state == "open" then tell(session.item, "Rolls are closed.") end
    session.state = "closed"
  end
  say("")
end

function Loot.forgetRoll()
  if session and session.state ~= "closed" then Loot.stopRoll() end
  session = nil
end

function Loot.addRoll(roll)
  if not session or session.state ~= "open" then return end
  table.insert(session.rolls, roll)
  LC.onChange()
end

function Loot.heard(message)
  if not session or session.state ~= "open" then return end
  local roll = LC.Game.rollIn(message)
  if roll then Loot.addRoll(roll) end
end

function Loot.order()
  if not session then return {}, {} end
  local members = Loot.members()
  if session.item.practice then
    members = { { name = me() } }
    for _, r in ipairs(session.rolls) do members[#members + 1] = { name = r.name } end
  end
  return LC.LootRules.order(session.rolls, members, session.allowed)
end

local function forgetOld()
  local list, oldest = saved().awards, time() - KEEP_DAYS * 24 * 3600
  for i = #list, 1, -1 do if list[i].time < oldest then table.remove(list, i) end end
  for id, u in pairs(saved().undone) do if u.time < oldest then saved().undone[id] = nil end end
  for key, at in pairs(saved().uncopied) do if at < oldest then saved().uncopied[key] = nil end end
end

local function record(item, winner, roll, held)
  local night, raid = LC.Night.current(), LC.Night.raid()
  local nobody = winner == LC.LootText.DISENCHANTED
  forgetOld()
  local award = {
    id = newId(), time = time(), item = item.id, link = item.link, name = item.name, winner = winner,
    off = roll and roll.off or false, roll = roll and roll.roll or nil,
    night = night and night.id, raid = raid and raid.number, held = held or nil,
  }
  table.insert(saved().awards, award)
  if raid then LC.LootShare.awarded(award) end
  session, Loot.chosen, bagsChanged = nil, nil, true
  if nobody then
    tell(item, item.link .. " will be disenchanted.")
    return say(item.name .. " is marked as disenchanted.")
  end
  tell(item, ("%s gets %s%s."):format(winner, item.link, roll and (" with " .. roll.roll) or ""))
  say(("%s gets %s.%s"):format(winner, item.name,
    held and not isMe(winner) and " Open a trade with them to hand it over." or ""))
  if held and not isMe(winner) then LC.Trade.afterAward(winner) end
end

-- Hands an item from the open body to someone. done hears true once the body no longer has it, or false
-- and why, and the game's own words if it gave any. One item at a time.
function Loot.hand(item, slot, receiver, done)
  if giving then return done(false, "Another item is being handed out.") end
  cleared[slot] = nil
  -- Before asking the game, which may refuse right away.
  giving, refusal = true, nil
  if not LC.Game.slotHolds(slot, item.id) or not LC.Game.giveLoot(slot, receiver) then
    giving = false
    return done(false, ("The game does not let %s have this now. They may be too far away."):format(receiver))
  end
  local waited = 0
  local function look()
    if cleared[slot] or bodyOpen and not LC.Game.slotHolds(slot, item.id) then
      giving = false
      return done(true)
    end
    if refusal then
      giving = false
      return done(false,
        ("The game refused to give this to %s, so it is not recorded. It said: %s"):format(receiver, refusal),
        refusal)
    end
    waited = waited + 0.25
    if waited >= GIVE_WAIT or not bodyOpen then
      giving = false
      return done(false,
        ("The game did not confirm that %s got it, so it is not recorded. Their bags may be full, "
          .. "or they already have one and can't carry two."):format(receiver))
    end
    LC.Game.after(0.25, look)
  end
  LC.Game.after(0.25, look)
end

local function give(item, slot, winner, roll)
  local receiver = winner == LC.LootText.DISENCHANTED and me() or winner
  Loot.hand(item, slot, receiver, function(worked, problem)
    if worked then return record(item, winner, roll, isMe(receiver)) end
    say(problem)
  end)
end

-- roll: the winning roll, or nil when there was none.
function Loot.award(item, winner, roll)
  if giving then return end
  if item.practice then
    session, Loot.chosen = nil, nil
    return say(("Practice: %s would get %s. Nothing was recorded."):format(winner, item.name))
  end
  if not Loot.isLooter() then return say("Only the Master Looter hands out loot.") end
  if session and session.state ~= "closed" then Loot.stopRoll() end
  for _, x in ipairs(Loot.bodyItems()) do
    if x.id == item.id then return give(x, x.slot, winner, roll) end
  end
  for _, x in ipairs(Loot.freeBagItems()) do
    if x.id == item.id then return record(x, winner, roll, true) end
  end
  say(("%s is not on an open body or in your bags. Open the body again."):format(item.name))
end

-- Whoever made an award, or is the Master Looter now, can take it back.
function Loot.canUndo(a)
  return a.from == nil or Loot.isLooter()
end

-- The item itself stays where it is, but the award no longer counts.
function Loot.undo(id)
  for _, a in ipairs(saved().awards) do
    if a.id == id and Loot.canUndo(a) then
      a.undone = true
      LC.LootShare.takenBack(a)
    end
  end
  say("Taken back. If someone already has the item, ask them to trade it to you.")
end

local function show(awards, night, raid)
  LC.Window.showText(LC.LootText.write(awards, night, raid, LC.Attendance.kills(night, raid)))
  -- Other copies are only told about loot, because each notes the kills it saw itself.
  if #awards > 0 then LC.LootShare.copied(night, raid) end
  LC.onChange()
end

function Loot.copy()
  local awards, night, raid = Loot.awards(), LC.Night.current(), LC.Night.raid()
  if #awards == 0 and not (raid and #LC.Attendance.kills(night.id, raid.number) > 0) then
    return say("There is no loot or boss kill to copy for this raid yet.")
  end
  show(awards, night.id, raid.number)
end

-- The newest raid that nobody copied, also when another night was pasted since.
function Loot.copyLast()
  local last, awards = LC.LootShare.uncopied(), {}
  if not last then return Loot.copy() end
  for _, a in ipairs(saved().awards) do
    if a.night == last.night and a.raid == last.raid then awards[#awards + 1] = named(a) end
  end
  show(awards, last.night, last.raid)
end

local PRETEND = { "Example Mage", "Example Priest" }

-- A made-up item to try rolling with. It posts nothing and records nothing.
function Loot.practice()
  Loot.forgetRoll()
  Loot.chosen = { id = 0, link = "[Practice Sword]", name = "Practice Sword", practice = true }
  Loot.startRoll(Loot.chosen)
  for i, name in ipairs(PRETEND) do
    LC.Game.after(i * 2, function()
      if session and session.item.practice then
        Loot.addRoll({ name = name, roll = math.random(100 - i + 1), low = 1, high = 100 - i + 1 })
      end
    end)
  end
end
