-- The loot page: the items to hand out, one item with its rolls, who got what, and the loot settings.
local _, LC = ...

local LootPage = {}
LC.LootPage = LootPage

-- A card is a setting: its name, what it does below, and its switch.
local ROW, CARD, GAP = 24, 44, 3
local choosingAnyone, choosingReceiver, inSettings = false, false, false

function LootPage.reset()
  choosingAnyone, choosingReceiver, inSettings = false, false, false
end

local function refresh()
  LC.Window.refresh()
end

function LootPage.choose(item)
  LC.Loot.forgetRoll()
  LC.Loot.chosen, choosingAnyone = item, false
  LC.Actions.say("")
end

local function names(members)
  local list = {}
  for i, m in ipairs(members) do list[i] = LC.Text.firstName(m.name) end
  return table.concat(list, ", ")
end

-- The night's rule: what it is called above the page, and what it means for a roll.
local RULES = {
  sr = { "Soft reserve (SR) night", "Items nobody reserved are MS > OS." },
  msos = { "MS > OS night", "/roll is main spec, /roll 99 is off-spec." },
}

local function nightRule()
  return LC.Night.current() and RULES[LC.Night.current().rule]
end

function LootPage.heading()
  return nightRule() and nightRule()[1] or ""
end

-- "settings" or "list", or nil while one item or one person is being chosen.
function LootPage.view()
  if LC.Loot.chosen or choosingReceiver and LC.Loot.isLooter() then return end
  return inSettings and "settings" or "list"
end

function LootPage.toggleSettings()
  inSettings = not inSettings
  refresh()
end

-- What decides who gets an item.
local function ruleFor(reservers)
  if #reservers > 0 then return "SR: " .. names(reservers) end
  return "MS > OS"
end

-- Draws rows below each other. Returns a function that adds one, and one that tells how far down it is.
local function column(canvas)
  local y = 0
  local function add(line)
    line.y, line.height = y, line.header and 20 or line.detail and CARD or ROW
    canvas.add(line)
    y = y + line.height + GAP
  end
  return add, function(space) y = y + (space or 0) return y end
end

local function headed(add, down, title, some, each)
  if #some == 0 then return end
  add({ header = true, text = ("%s (%d)"):format(title, #some) })
  for _, x in ipairs(some) do
    local line = each(x)
    line.ground = "plain"
    add(line)
  end
  down(6)
end

local function drawItem(canvas, members)
  local Loot = LC.Loot
  local item, session = Loot.chosen, Loot.session()
  local add, down = column(canvas)
  add({
    ground = "move", text = item.link, button = "Back", onButton = function() LootPage.choose(nil) end,
  })
  local reservers = item.practice and {} or LC.Night.reservers(item.id, members)
  add({
    header = true,
    text = #reservers > 0 and "SR: only " .. names(reservers) .. " may roll."
      or "MS > OS: /roll is main spec, /roll 99 off-spec.",
  })
  if session and session.state == "open" then
    add({ header = true, text = ("Rolling, %d seconds left"):format(session.left) })
  end

  local won = {}
  for _, a in ipairs(Loot.awards()) do
    if a.item == item.id and not a.undone then won[LC.Text.key(a.winner)] = true end
  end
  local function award(name, roll)
    return function() Loot.award(item, name, roll) end
  end
  if choosingAnyone then
    headed(add, down, "Who gets it?", members, function(m)
      return { text = m.name, class = m.class, button = "Award", onButton = award(m.name) }
    end)
    return down()
  end

  local good, ignored = Loot.order()
  local class, reserved = {}, {}
  for _, m in ipairs(reservers) do reserved[LC.Text.key(m.name)] = true end
  for _, m in ipairs(members) do class[LC.Text.key(m.name)] = m.class end
  headed(add, down, "Rolls", good, function(r)
    local key = LC.Text.key(r.name)
    local notes = { (r.off and "OS " or reserved[key] and "SR " or "MS ") .. r.roll }
    if r.tie then notes[#notes + 1] = "tie" end
    if won[key] then notes[#notes + 1] = "already won one" end
    return {
      text = r.name, class = class[key], note = table.concat(notes, ", "),
      noteColor = r == good[1] and "beer" or nil, button = "Award", onButton = award(r.name, r),
    }
  end)
  headed(add, down, "Do not count", ignored, function(r)
    return { text = r.name, note = ("%d, %s"):format(r.roll, r.why) }
  end)
  if #good == 0 then
    headed(add, down, "Reserved by", reservers, function(m)
      return {
        text = m.name, class = m.class, button = "Award", onButton = award(m.name),
        note = won[LC.Text.key(m.name)] and "already won one" or #reservers == 1 and "the only one" or nil,
      }
    end)
  end
  add({
    ground = "plain", text = "Someone else",
    onClick = function()
      choosingAnyone = true
      refresh()
    end,
  })
  if not item.practice then
    add({
      ground = "plain", text = "Nobody wants it", button = "Disenchant",
      onButton = award(LC.LootText.DISENCHANTED),
    })
  end
  return down()
end

local function switch(text, detail, on, set)
  local function flip()
    set(not on)
    refresh()
  end
  return {
    ground = "plain", text = text, detail = detail, button = on and "On" or "Off",
    buttonKind = on and "main" or "side", onButton = flip, onClick = flip,
  }
end

local function drawReceivers(canvas, members)
  local add, down = column(canvas)
  local function pick(name)
    return function()
      if name ~= false then LC.AutoLoot.sendTo(name) end
      choosingReceiver = false
      refresh()
    end
  end
  add({ ground = "move", text = "Who gets unreserved loot?", button = "Back", onButton = pick(false) })
  add({ ground = "plain", text = "Nobody, turn it off", button = "Choose", onButton = pick(nil) })
  for _, m in ipairs(members) do
    add({ ground = "plain", text = m.name, class = m.class, button = "Choose", onButton = pick(m.name) })
  end
  return down()
end

local function drawAuto(add)
  local Auto = LC.AutoLoot
  local name = Auto.person()
  local function choose()
    choosingReceiver = true
    refresh()
  end
  add({
    ground = "plain", text = "Send unreserved loot to one person",
    detail = name and "Goes to " .. LC.Text.firstName(name) .. " when you open a body."
      or "Off. Used instead of keeping all loot.",
    button = name and "Change" or "Choose", onButton = choose, onClick = choose,
    tip = {
      "Unreserved loot", "Goes to one person when you open a body.",
      "Reserved and legendary items never do.", "It turns off when you leave the group.",
    },
  })
  if not name then return end
  for _, q in ipairs(Auto.QUALITIES) do
    add(switch("      " .. q.name .. " items", nil, Auto.sends(q.number), function(on)
      Auto.setSends(q.number, on)
    end))
  end
end

local function drawSettings(canvas)
  local Loot = LC.Loot
  local add, down = column(canvas)
  local looter = Loot.isLooter()
  add({ header = true, text = "When you open a body" })
  if looter then
    add(switch("Keep all loot for the end", "It goes to your bags, to roll out later.",
      LC.AutoLoot.keepsAll(), LC.AutoLoot.setKeepsAll))
    drawAuto(add)
  end
  add(switch("Show the Loot tab", "Lists what dropped and who reserved it.",
    Loot.opensItself(), Loot.setOpensItself))
  down(8)
  add({ header = true, text = "Trading with a winner" })
  add(switch("Open the trade after Award", "For items in your bags, if they are close.",
    LC.Trade.opensItself(), LC.Trade.setOpensItself))
  add(switch("Put their items in the trade", "You still check it and accept.",
    LC.Trade.fills(), LC.Trade.setFills))
  if not looter then
    down(8)
    add({ header = true, text = "The Master Looter has two more settings here." })
  end
  return down()
end

-- What happens to loot on a body, so the Master Looter sees it without opening the settings.
local function autoSummary()
  local name = LC.AutoLoot.person()
  if LC.AutoLoot.keepsAll() then return "Keeping all loot in your bags for the end." end
  if name then return "Sending unreserved loot to " .. LC.Text.firstName(name) .. "." end
end

-- Returns how far down it drew.
function LootPage.draw(canvas, members)
  local Loot = LC.Loot
  if Loot.chosen then return drawItem(canvas, members) end
  if choosingReceiver and Loot.isLooter() then return drawReceivers(canvas, members) end
  if inSettings then return drawSettings(canvas) end
  local add, down = column(canvas)
  local looter = Loot.isLooter()
  if LC.Game.hasGargul() then
    add({ header = true, text = "Gargul is on too. Use only one of them for each item." })
  end
  if nightRule() then add({ header = true, text = nightRule()[2] }) end
  local summary = not looter and "Only the Master Looter can hand out loot." or autoSummary()
  if summary then add({ header = true, text = summary }) end
  down(6)
  local function choosable()
    return function(item)
      local reservers = LC.Night.reservers(item.id, members)
      local reserved = #reservers > 0
      local rule = ruleFor(reservers)
      -- In the bags the time left matters most, so it comes first.
      local shown = item.left and item.left .. ", " .. rule or rule
      return {
        text = item.link, note = shown, noteColor = reserved and "beer" or nil,
        tip = { item.name, rule, item.left and "Time left to trade: " .. item.left },
        onClick = function() LootPage.choose(item) end,
      }
    end
  end
  local onBody = looter and Loot.bodyItems() or {}
  local inBags = looter and Loot.freeBagItems() or {}
  headed(add, down, "On this body", onBody, choosable())
  headed(add, down, "In your bags", inBags, choosable())
  if looter and #onBody + #inBags == 0 then
    add({ header = true, text = "Open a body to see its loot." })
  end

  local left = {}
  for _, item in ipairs(Loot.bagItems()) do left[item.id] = item.left end
  headed(add, down, "To trade", Loot.toTrade(), function(a)
    return {
      text = a.link,
      note = ("to %s, %s"):format(LC.Text.firstName(a.winner), left[a.item] or "not in your bags"),
      tip = { a.name, "For " .. a.winner, left[a.item] and "Time left to trade: " .. left[a.item] },
      button = "Trade", onButton = function() LC.Trade.start(a.winner) end,
    }
  end)

  local tonight = {}
  for _, a in ipairs(Loot.awards()) do
    if not a.undone then table.insert(tonight, 1, a) end
  end
  local night, raid = LC.Night.current(), LC.Night.raid()
  if #tonight > 0 and not LC.LootShare.isCopied(night.id, raid.number) then
    add({ header = true, text = "Nobody has copied this loot for the planner yet." })
  end
  headed(add, down, "Handed out", tonight, function(a)
    local nobody = a.winner == LC.LootText.DISENCHANTED
    local how = a.off and "OS" or a.roll and "MS" or nil
    for _, m in ipairs(nobody and {} or LC.Night.reservers(a.item, members)) do
      if LC.Text.key(m.name) == LC.Text.key(a.winner) and not a.off then how = "SR" end
    end
    local winner = LC.Text.firstName(a.winner) .. (how and ", " .. how or "")
    return {
      text = a.link, note = nobody and "disenchanted" or winner,
      tip = { a.name, nobody and "Disenchanted" or a.winner, a.roll and "Rolled " .. a.roll or nil },
      button = Loot.canUndo(a) and "Undo" or nil, onButton = function() Loot.undo(a.id) end,
    }
  end)
  return down()
end
