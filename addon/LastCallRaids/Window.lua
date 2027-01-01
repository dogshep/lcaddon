-- The window around the pages: the header, the tabs, pasting, and the buttons at the bottom.
local _, LC = ...

local Window = {}
LC.Window = Window

local Look = LC.Look
local WIDTH, HEIGHT, EDGE = 420, 569, 14
local INSIDE = WIDTH - 2 * EDGE
-- Four buttons beside each other at the bottom.
local BUTTON, BUTTON_GAP = 93, 6
-- The buttons leave room below them for the version.
local BUTTONS_AT = 22

local frame, status, notice, canvas, scroll, paste, tabs, raidButtons
local titleButton, looterButton, inviteButton, sortButton, rolesButton, pasteButton, postButton, count
local copyButton, rollButton, readyButton, settingsButton, clearButton
-- page: raid, loot or jobs.
local page, choosingRaid = "raid", false

-- "2027-01-05T23:15:00Z" as local time, because raiders do not think in UTC.
local function localTime(at)
  local y, mo, d, h, mi = (at or ""):match("^(%d+)-(%d+)-(%d+)T(%d+):(%d+)")
  if not y then return "at an unknown time" end
  local asLocal = time({ year = y, month = mo, day = d, hour = h, min = mi, isdst = false })
  local now = time()
  local utc = date("!*t", now)
  utc.isdst = false
  return date("%b %d, %H:%M", asLocal + (now - time(utc)))
end

local function drawRaids(night)
  for i, raid in ipairs(night and night.raids or {}) do
    local b = raidButtons[i]
    if not b then
      b = Look.button(canvas.child, "", INSIDE, nil)
      raidButtons[i] = b
    end
    b:ClearAllPoints()
    b:SetPoint("TOPLEFT", 0, -26 - (i - 1) * 32)
    b:SetText(raid.name)
    b:SetScript("OnClick", function()
      LC.RaidPage.reset()
      LC.JobsPage.reset()
      LC.LootPage.reset()
      choosingRaid = false
      LC.Night.chooseRaid(raid.number)
      Window.refresh()
    end)
    b:Show()
  end
  for i = (night and #night.raids or 0) + 1, #raidButtons do raidButtons[i]:Hide() end
end

local function drawHeader(night, raid)
  titleButton:SetText(night and night.title or "")
  titleButton:SetEnabled(night ~= nil and #night.raids > 1)
  local copied = night and "copied " .. localTime(night.copiedAt) or ""
  status:SetText(raid and raid.name .. ", " .. copied or copied)
end

local function drawLooter()
  local on, name = LC.Game.masterLooter()
  looterButton:SetShown(LC.Game.inGroup() and page ~= "jobs")
  looterButton:SetText("Looter: " .. (on and (name and LC.Text.firstName(name) or "on") or "off"))
  looterButton:SetEnabled(LC.Game.isLeader() and true or false)
end

-- What the button does next: start, stop, roll again, or let the tied people roll.
local function rollStep()
  local item, session = LC.Loot.chosen, LC.Loot.session()
  if session and session.state ~= "closed" then return "Stop roll", LC.Loot.stopRoll end
  local tied = session and LC.LootRules.tied((LC.Loot.order()))
  if tied then return "Reroll the tie", function() LC.Loot.startRoll(item, tied) end end
  return session and "Roll again" or "Start roll", function()
    LC.Loot.startRoll(item, session and session.allowed)
  end
end

local function drawRollButton(onLoot)
  local shown = onLoot and LC.Loot.chosen ~= nil
  rollButton:SetShown(shown)
  if shown then rollButton:SetText((rollStep())) end
end

function Window.refresh()
  if not frame or not frame:IsShown() then return end
  local pasting = paste.scroll:IsShown()
  local night, raid = LC.Night.current(), LC.Night.raid()
  local busy = LC.Actions.busy()
  local ready = not pasting and raid ~= nil and not choosingRaid
  local onRaid, onJobs, onLoot = ready and page == "raid", ready and page == "jobs", ready and page == "loot"

  notice:SetText(LC.Actions.notice)
  drawHeader(night, raid)
  for name, tab in pairs(tabs) do
    tab.choose(name == page)
    tab:SetShown(ready)
  end
  scroll:SetShown(not pasting)
  pasteButton:SetText(pasting and "Read night" or "Paste night")
  pasteButton.setKind((pasting or not night) and "main" or "side")
  pasteButton:SetShown(not onJobs and not onLoot)
  clearButton:SetShown(pasting and night ~= nil)
  sortButton:SetShown(onRaid)
  sortButton:SetEnabled(not busy)
  rolesButton:SetShown(onRaid)
  rolesButton:SetEnabled(not busy)
  inviteButton:SetShown(onRaid)
  postButton:SetShown(onJobs and #LC.Night.jobs() > 0)
  local lootView = onLoot and LC.LootPage.view()
  copyButton:SetShown(onLoot and lootView ~= "settings")
  settingsButton:SetShown(lootView and true or false)
  settingsButton:SetText(lootView == "settings" and "Back to loot" or "Settings")
  drawRollButton(onLoot)
  count:SetShown(ready)
  looterButton:Hide()
  readyButton:SetShown(onRaid and LC.Game.inGroup())

  if pasting then
    count:Show()
    count:SetText("In the planner, select Copy for addon and\nCopy night. Then press Ctrl+V here.")
    return
  end
  if not ready then
    canvas.clear()
    LC.JobsPage.hide(canvas)
    drawRaids(night)
    if night then canvas.add({ y = 0, header = true, text = "Which raid are you leading?" })
    else canvas.add({ y = 0, header = true, text = "No raid night yet. Select Paste night." }) end
    return canvas.finish(60 + 32 * (night and #night.raids or 0))
  end
  local members = LC.Game.members()
  if not members then
    -- The lists from before the fight stay on screen.
    notice:SetText("The game hides names during this fight.")
    return
  end
  local lists = LC.Night.lists(members, LC.Game.inRaid())
  Window.missing = lists.missing
  local canInvite = 0
  for _, person in ipairs(lists.missing) do
    if person.known then canInvite = canInvite + 1 end
  end
  inviteButton:SetText(busy and "Stop" or canInvite > 0 and ("Invite " .. canInvite) or "Invite")
  count:SetText(("%d of %d here, %d missing"):format(
    #lists.here + #lists.misplaced, #raid.people, #lists.missing))
  -- The raid count means nothing on the Loot tab, where the night's rule matters.
  if page == "loot" then count:SetText(LC.LootPage.heading()) end
  count:SetTextColor(unpack(Look.color[page == "loot" and "beer" or "foam"]))
  drawLooter()
  drawRaids(nil)
  canvas.clear()
  if page == "loot" then
    LC.JobsPage.hide(canvas)
    return canvas.finish(LC.LootPage.draw(canvas, members))
  end
  if page == "jobs" then
    return canvas.finish(LC.JobsPage.draw(canvas, LC.Night.whoIs(members), INSIDE))
  end
  LC.JobsPage.hide(canvas)
  canvas.finish(LC.RaidPage.draw(canvas, members, lists, INSIDE))
end

local function readPaste()
  if not paste.scroll:IsShown() then
    paste.box:SetText("")
    paste.scroll:Show()
    paste.box:SetFocus()
    LC.Actions.notice = ""
    return Window.refresh()
  end
  local ok, problem = true, ""
  -- Pressing the button with nothing in the box goes back.
  if paste.box:GetText():find("%S") then ok, problem = LC.Night.load(paste.box:GetText()) end
  LC.Actions.notice = problem or ""
  if ok then
    LC.RaidPage.reset()
    LC.JobsPage.reset()
    choosingRaid = false
    paste.scroll:Hide()
    paste.box:ClearFocus()
  end
  Window.refresh()
end

-- Also stops what is under way, because inviting, sorting and rolling all work from the night.
local function clearNight()
  LC.Actions.stop("")
  LC.Loot.forgetRoll()
  LC.Loot.chosen = nil
  LC.Night.clear()
  LC.RaidPage.reset()
  LC.JobsPage.reset()
  LC.LootPage.reset()
  page, choosingRaid = "raid", false
  paste.scroll:Hide()
  paste.box:ClearFocus()
  LC.Actions.say(LC.LootShare.uncopied() and "Night cleared. For loot not copied yet: /lc loot copy"
    or "Night cleared.")
end

local function makeTab(text, place, name)
  local tab = Look.button(frame, text, INSIDE / 3, function()
    page = name
    LC.RaidPage.reset()
    LC.LootPage.reset()
    scroll:SetVerticalScroll(0)
    Window.refresh()
  end, "text")
  tab:SetPoint("TOPLEFT", EDGE + (place - 1) * INSIDE / 3, -52)
  local line = tab:CreateTexture(nil, "ARTWORK")
  line:SetPoint("BOTTOMLEFT", 0, -3)
  line:SetPoint("BOTTOMRIGHT", 0, -3)
  line:SetHeight(3)
  function tab.choose(on)
    tab.setKind(on and "open" or "text")
    local color = on and Look.color.beer or Look.color.line
    line:SetColorTexture(color[1], color[2], color[3], 1)
  end
  return tab
end

-- A neon box that can be moved and closes with Escape. Returns it with its close button.
local function neonBox(name, width, height)
  local box = CreateFrame("Frame", name, UIParent)
  box:SetSize(width, height)
  box:SetClampedToScreen(true)
  box:SetMovable(true)
  box:EnableMouse(true)
  box:RegisterForDrag("LeftButton")
  box:SetScript("OnDragStart", box.StartMoving)
  box:SetScript("OnDragStop", box.StopMovingOrSizing)
  Look.slice(box, "Window.tga", 32, 12)
  table.insert(UISpecialFrames, name)
  local close = Look.button(box, "x", 24, function() box:Hide() end, "text")
  close:SetPoint("TOPRIGHT", -6, -8)
  return box
end

Window.neonBox = neonBox

local function buildHeader()
  local logo = Look.logo(frame, 38)
  logo:SetPoint("TOPLEFT", 10, -8)
  local title = Look.title(frame, "Last Call")
  title:SetPoint("TOPLEFT", 54, -15)
  titleButton = Look.button(frame, "", 220, function()
    choosingRaid = not choosingRaid
    Window.refresh()
  end, "text")
  titleButton:SetHeight(18)
  titleButton:SetPoint("TOPRIGHT", -32, -9)
  status = Look.label(frame, "GameFontHighlightSmall")
  status:SetTextColor(unpack(Look.color.quiet))
  status:SetWidth(220)
  status:SetJustifyH("CENTER")
  status:SetPoint("TOPRIGHT", -32, -29)
end

local function build()
  frame = neonBox("LastCallRaidsWindow", WIDTH, HEIGHT)
  frame:SetFrameStrata("HIGH")
  frame:SetScript("OnDragStop", function()
    frame:StopMovingOrSizing()
    local point, _, relative, x, y = frame:GetPoint()
    LC.Night.db().window = { point = point, relative = relative, x = x, y = y }
  end)
  local at = LC.Night.db().window
  frame:SetPoint(at.point or "CENTER", UIParent, at.relative or "CENTER", at.x or 0, at.y or 0)
  buildHeader()

  count = Look.label(frame)
  count:SetPoint("TOPLEFT", EDGE, -90)
  looterButton = Look.button(frame, "", 130, function()
    LC.RaidPage.chooseLooter()
    Window.refresh()
  end)
  looterButton:SetHeight(22)
  looterButton:SetPoint("TOPRIGHT", -EDGE, -86)
  readyButton = Look.button(frame, "Ready?", 66, function() LC.ReadyWindow.show() end)
  readyButton:SetHeight(22)
  readyButton:SetPoint("TOPRIGHT", -EDGE - 136, -86)
  notice = Look.label(frame)
  notice:SetTextColor(unpack(Look.color.beer))
  notice:SetPoint("BOTTOMLEFT", EDGE, BUTTONS_AT + 33)
  notice:SetWidth(INSIDE)
  local version = Look.label(frame, "GameFontHighlightSmall")
  version:SetTextColor(unpack(Look.color.quiet))
  version:SetPoint("BOTTOMRIGHT", -EDGE, 7)
  version:SetText(LC.Game.version())

  raidButtons, paste = {}, {}
  scroll = Look.scroller(frame)
  scroll:SetPoint("TOPLEFT", EDGE, -116)
  scroll:SetPoint("BOTTOMRIGHT", -EDGE, BUTTONS_AT + 65)
  canvas = Look.canvas(scroll, INSIDE)
  paste.scroll, paste.box = Look.textBox(frame, INSIDE)
  paste.scroll:SetPoint("TOPLEFT", EDGE, -124)
  paste.scroll:SetPoint("BOTTOMRIGHT", -EDGE, BUTTONS_AT + 65)
  paste.scroll:Hide()
  tabs = {
    raid = makeTab("Raid", 1, "raid"), loot = makeTab("Loot", 2, "loot"),
    jobs = makeTab("Boss jobs", 3, "jobs"),
  }

  pasteButton = Look.button(frame, "Paste night", BUTTON, readPaste)
  pasteButton:SetPoint("BOTTOMLEFT", EDGE, BUTTONS_AT)
  clearButton = Look.button(frame, "Clear night", BUTTON, clearNight)
  clearButton:SetPoint("BOTTOMRIGHT", -EDGE, BUTTONS_AT)
  sortButton = Look.button(frame, "Sort groups", BUTTON, function() LC.Actions.sort(LC.Night.wanted) end)
  sortButton:SetPoint("BOTTOMLEFT", EDGE + BUTTON + BUTTON_GAP, BUTTONS_AT)
  rolesButton = Look.button(frame, "Set roles", BUTTON, function() LC.Actions.roles() end)
  rolesButton:SetPoint("BOTTOMRIGHT", -EDGE - BUTTON - BUTTON_GAP, BUTTONS_AT)
  inviteButton = Look.button(frame, "Invite", BUTTON, function()
    if LC.Actions.busy() then return LC.Actions.stop() end
    LC.Actions.invite(Window.missing or {}, LC.Night.raid().size)
  end, "main")
  inviteButton:SetPoint("BOTTOMRIGHT", -EDGE, BUTTONS_AT)
  postButton = Look.button(frame, "Post these jobs to raid chat", INSIDE, function()
    local members = LC.Game.members()
    if members then LC.Actions.post(LC.Jobs.lines(LC.JobsPage.boss(), LC.Night.whoIs(members))) end
  end, "main")
  postButton:SetPoint("BOTTOMLEFT", EDGE, BUTTONS_AT)
  copyButton = Look.button(frame, "Copy loot", BUTTON, function() LC.Loot.copy() end)
  copyButton:SetPoint("BOTTOMLEFT", EDGE, BUTTONS_AT)
  rollButton = Look.button(frame, "Start roll", 130, function() select(2, rollStep())() end, "main")
  rollButton:SetPoint("BOTTOMRIGHT", -EDGE, BUTTONS_AT)
  settingsButton = Look.button(frame, "Settings", BUTTON, function()
    scroll:SetVerticalScroll(0)
    LC.LootPage.toggleSettings()
  end)
  settingsButton:SetPoint("BOTTOMRIGHT", -EDGE, BUTTONS_AT)
  frame:SetScript("OnShow", function() Window.refresh() end)
  frame:Hide()
end

function Window.toggle()
  if not frame then build() end
  frame:SetShown(not frame:IsShown())
end

function Window.show()
  if not frame then build() end
  frame:Show()
  Window.refresh()
end

function Window.showPage(name)
  page = name
  LC.LootPage.reset()
  Window.show()
end

-- Shows text to copy with Ctrl+C.
function Window.showText(text)
  local copy = Window.copy
  if not copy then
    copy = neonBox("LastCallRaidsCopy", WIDTH, 320)
    copy:SetPoint("CENTER")
    copy:SetFrameStrata("DIALOG")
    local label = Look.label(copy)
    label:SetPoint("TOPLEFT", EDGE, -14)
    label:SetText("Press Ctrl+C to copy")
    copy.scroll, copy.box = Look.textBox(copy, INSIDE)
    copy.scroll:SetPoint("TOPLEFT", EDGE, -40)
    copy.scroll:SetPoint("BOTTOMRIGHT", -EDGE, 16)
    Window.copy = copy
  end
  copy:Show()
  copy.box:SetText(text)
  copy.box:SetFocus()
  copy.box:HighlightText()
end
