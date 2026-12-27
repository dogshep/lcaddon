-- The window: choose a raid, see who is missing, invite and sort.
local _, LC = ...

local Window = {}
LC.Window = Window

local WIDTH, HEIGHT, ROW = 440, 520, 20

local frame, status, notice, list, paste, raidButtons, rows
local inviteButton, sortButton, pasteButton
-- The member on another character that the officer selected first.
local standInFrom
local choosingLooter = false
local showingJobs = false

local function button(parent, text, width, onClick)
  local b = CreateFrame("Button", nil, parent, "UIPanelButtonTemplate")
  b:SetSize(width, 24)
  b:SetText(text)
  b:SetScript("OnClick", onClick)
  return b
end

local function label(parent, font)
  local text = parent:CreateFontString(nil, "OVERLAY", font or "GameFontHighlight")
  text:SetJustifyH("LEFT")
  return text
end

-- A text box that scrolls, for pasting and copying long text.
local function textBox(parent)
  local scroll = CreateFrame("ScrollFrame", nil, parent, "UIPanelScrollFrameTemplate")
  local box = CreateFrame("EditBox", nil, scroll)
  box:SetMultiLine(true)
  box:SetAutoFocus(false)
  box:SetMaxLetters(0)
  box:SetFontObject(ChatFontNormal)
  box:SetWidth(WIDTH - 70)
  box:SetScript("OnEscapePressed", box.ClearFocus)
  scroll:SetScrollChild(box)
  scroll:EnableMouse(true)
  scroll:SetScript("OnMouseDown", function() box:SetFocus() end)
  return scroll, box
end

local function makeRow(i)
  local row = CreateFrame("Button", nil, list.child)
  row:SetSize(WIDTH - 60, ROW)
  row:SetPoint("TOPLEFT", 0, -(i - 1) * ROW)
  row:SetHighlightTexture("Interface\\QuestFrame\\UI-QuestTitleHighlight", "ADD")
  row.name = label(row)
  row.name:SetPoint("LEFT", 4, 0)
  row.note = label(row, "GameFontDisableSmall")
  row.note:SetPoint("LEFT", row.name, "RIGHT", 8, 0)
  row.invite = button(row, "Invite", 60, function() row.onInvite() end)
  row.invite:SetHeight(18)
  row.invite:SetPoint("RIGHT", -2, 0)
  row.note:SetPoint("RIGHT", row.invite, "LEFT", -4, 0)
  row.note:SetWordWrap(false)
  rows[i] = row
  return row
end

local function drawRows(entries)
  for i, entry in ipairs(entries) do
    local row = rows[i] or makeRow(i)
    row.name:SetFontObject(entry.header and GameFontNormal or GameFontHighlight)
    row.name:SetText(entry.text)
    local color = entry.class and RAID_CLASS_COLORS[entry.class:upper()]
    if color then row.name:SetTextColor(color.r, color.g, color.b) end
    row.note:SetText(entry.note or "")
    row:SetScript("OnClick", entry.onClick)
    row:EnableMouse(entry.onClick ~= nil)
    row.onInvite = entry.onInvite
    row.invite:SetText(entry.button or "Invite")
    row.invite:SetShown(entry.onInvite ~= nil)
    row:Show()
  end
  for i = #entries + 1, #rows do rows[i]:Hide() end
  list.child:SetHeight(math.max(1, #entries * ROW))
end

local function inviteOne(person)
  return person.known and function()
    LC.Actions.invite({ person }, LC.Night.raid().size)
  end or nil
end

local function describe(person)
  local text = (person.spec .. " " .. person.class):gsub("^ ", "")
  if not person.known then text = text .. ", no in-game name" end
  local answer = LC.Actions.answers[LC.Text.key(person.name)]
  return answer and (text .. ", " .. answer) or text
end

-- The lists as rows, kept apart from drawing them.
function Window.entries(lists)
  local entries = {}
  local function section(title, some, each)
    if #some == 0 then return end
    entries[#entries + 1] = { header = true, text = ("%s (%d)"):format(title, #some) }
    for _, x in ipairs(some) do entries[#entries + 1] = each(x) end
  end
  section(standInFrom and ("Who is " .. standInFrom .. "?") or "Missing", lists.missing, function(p)
    return {
      text = p.name, class = p.class, note = describe(p),
      onInvite = not standInFrom and inviteOne(p) or nil,
      onClick = standInFrom and function()
        LC.Night.standIn(standInFrom, p)
        standInFrom = nil
        Window.refresh()
      end or nil,
    }
  end)
  section("In the wrong group", lists.misplaced, function(x)
    return {
      text = x.member.name, class = x.person.class,
      note = ("in group %d, planned for %d"):format(x.member.group, x.person.group),
    }
  end)
  section("Not on the roster", lists.extra, function(m)
    return {
      text = m.name, class = m.class,
      note = standInFrom == m.name and "click again to cancel"
        or "click if this is someone who is missing",
      onClick = function()
        standInFrom = standInFrom ~= m.name and m.name or nil
        Window.refresh()
      end,
    }
  end)
  section("From the bench", lists.benchHere, function(x)
    return { text = x.member.name, class = x.person.class, note = describe(x.person) }
  end)
  section("In place", lists.here, function(x)
    local standsIn = LC.Night.standInFor(x.member.name)
    return {
      text = x.member.name, class = x.person.class,
      note = ("group %d"):format(x.person.group)
        .. (standsIn and (", here as " .. x.person.name .. ". Click to undo") or "")
        .. (x.member.online == false and ", offline" or ""),
      onClick = standsIn and function()
        LC.Night.standIn(x.member.name, nil)
        Window.refresh()
      end or nil,
    }
  end)
  section("Bench", lists.bench, function(p)
    return { text = p.name, class = p.class, note = describe(p), onInvite = inviteOne(p) }
  end)
  return entries
end

-- Everyone in the group, to choose who hands out the loot.
local function looterChoices(members)
  local entries = {
    { header = true, text = "Who is the Master Looter?", note = "click here to cancel",
      onClick = function()
        choosingLooter = false
        Window.refresh()
      end },
  }
  for _, member in ipairs(members) do
    entries[#entries + 1] = {
      text = member.name, class = member.class,
      onClick = function()
        choosingLooter = false
        LC.Actions.masterLooter(member.name)
      end,
    }
  end
  return entries
end

-- Every boss with its jobs, one row per person.
function Window.jobEntries(bosses, whoIs)
  local entries = {
    { header = true, text = "Boss jobs", note = "click here to go back",
      onClick = function()
        showingJobs = false
        Window.refresh()
      end },
  }
  for _, boss in ipairs(bosses) do
    entries[#entries + 1] = {
      header = true, text = LC.Jobs.bossName(boss), button = "Post",
      onInvite = function() LC.Actions.post(LC.Jobs.lines(boss, whoIs)) end,
    }
    for _, job in ipairs(boss.jobs) do
      entries[#entries + 1] = {
        text = job.name .. (job.mark ~= "" and (" (" .. job.mark .. ")") or ""), note = job.tip,
      }
      for _, place in ipairs(job.places) do
        local name, here = LC.Jobs.place(place, whoIs)
        entries[#entries + 1] = {
          text = "    " .. name, note = place.person and not here and "not in the group" or nil,
        }
      end
    end
  end
  return entries
end

local function jobsRow()
  return {
    text = "Boss jobs", note = "click to see and post them",
    onClick = function()
      standInFrom, choosingLooter, showingJobs = nil, false, true
      Window.refresh()
    end,
  }
end

local function looterRow()
  local on, name = LC.Game.masterLooter()
  local leads = LC.Game.isLeader()
  return {
    text = "Master Looter: " .. (on and (name or "on") or "off"),
    note = leads and "click to choose" or nil,
    onClick = leads and function()
      standInFrom, choosingLooter = nil, true
      Window.refresh()
    end or nil,
  }
end

local function drawRaids(night, chosen)
  for i, raid in ipairs(night and night.raids or {}) do
    local b = raidButtons[i]
    if not b then
      b = button(frame, "", 90, nil)
      raidButtons[i] = b
    end
    b:SetWidth((WIDTH - 32) / #night.raids - 4)
    b:ClearAllPoints()
    if i == 1 then b:SetPoint("TOPLEFT", 16, -66)
    else b:SetPoint("LEFT", raidButtons[i - 1], "RIGHT", 4, 0) end
    b:SetText(raid.name)
    b:SetEnabled(chosen ~= raid)
    b:SetScript("OnClick", function()
      standInFrom = nil
      LC.Night.chooseRaid(raid.number)
      Window.refresh()
    end)
    b:Show()
  end
  for i = (night and #night.raids or 0) + 1, #raidButtons do raidButtons[i]:Hide() end
end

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

function Window.refresh()
  if not frame or not frame:IsShown() then return end
  local pasting = paste.scroll:IsShown()
  local night, raid = LC.Night.current(), LC.Night.raid()
  local busy = LC.Actions.busy()
  notice:SetText(LC.Actions.notice)
  drawRaids(not pasting and night or nil, raid)
  list.scroll:SetShown(not pasting)
  pasteButton:SetText(pasting and "Read night" or "Paste night")
  inviteButton:SetText(busy and "Stop" or "Invite")
  inviteButton:SetShown(not pasting and raid ~= nil)
  sortButton:SetShown(not pasting and raid ~= nil)
  sortButton:SetEnabled(not busy)
  if pasting then
    status:SetText("In the planner, select Copy for addon and Copy night. Then press Ctrl+V here.")
    return
  end
  if not night then
    status:SetText("No raid night yet. Select Paste night.")
    return drawRows({})
  end
  status:SetText(night.title .. "\nCopied " .. localTime(night.copiedAt))
  if not raid then
    notice:SetText("Which raid are you leading?")
    return drawRows({})
  end
  local members = LC.Game.members()
  if not members then
    -- The lists from before the fight stay on screen.
    notice:SetText("The game hides names during this fight.")
    return
  end
  local lists = LC.Night.lists(members, LC.Game.inRaid())
  Window.missing = lists.missing
  if showingJobs and #LC.Night.jobs() > 0 then
    return drawRows(Window.jobEntries(LC.Night.jobs(), LC.Night.whoIs(members)))
  end
  if choosingLooter and LC.Game.isLeader() then return drawRows(looterChoices(members)) end
  local entries = Window.entries(lists)
  if #LC.Night.jobs() > 0 then table.insert(entries, 1, jobsRow()) end
  if LC.Game.inGroup() then table.insert(entries, 1, looterRow()) end
  drawRows(entries)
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
    standInFrom = nil
    paste.scroll:Hide()
    paste.box:ClearFocus()
  end
  Window.refresh()
end

local function build()
  frame = CreateFrame("Frame", "LastCallRaidsWindow", UIParent, "BasicFrameTemplateWithInset")
  frame:SetSize(WIDTH, HEIGHT)
  frame:SetFrameStrata("HIGH")
  frame:SetClampedToScreen(true)
  frame:SetMovable(true)
  frame:EnableMouse(true)
  frame:RegisterForDrag("LeftButton")
  frame:SetScript("OnDragStart", frame.StartMoving)
  frame:SetScript("OnDragStop", function()
    frame:StopMovingOrSizing()
    local point, _, relative, x, y = frame:GetPoint()
    LC.Night.db().window = { point = point, relative = relative, x = x, y = y }
  end)
  local at = LC.Night.db().window
  frame:SetPoint(at.point or "CENTER", UIParent, at.relative or "CENTER", at.x or 0, at.y or 0)
  table.insert(UISpecialFrames, "LastCallRaidsWindow")
  if frame.TitleText then frame.TitleText:SetText("Last Call Raids") end

  status = label(frame)
  status:SetPoint("TOPLEFT", 16, -32)
  status:SetWidth(WIDTH - 32)
  notice = label(frame, "GameFontNormal")
  notice:SetPoint("BOTTOMLEFT", 16, 42)
  notice:SetWidth(WIDTH - 32)

  raidButtons, rows, list, paste = {}, {}, {}, {}
  list.scroll = CreateFrame("ScrollFrame", nil, frame, "UIPanelScrollFrameTemplate")
  list.scroll:SetPoint("TOPLEFT", 16, -96)
  list.scroll:SetPoint("BOTTOMRIGHT", -36, 78)
  list.child = CreateFrame("Frame", nil, list.scroll)
  list.child:SetSize(WIDTH - 60, 1)
  list.scroll:SetScrollChild(list.child)

  paste.scroll, paste.box = textBox(frame)
  paste.scroll:SetPoint("TOPLEFT", 16, -70)
  paste.scroll:SetPoint("BOTTOMRIGHT", -36, 78)
  paste.scroll:Hide()

  pasteButton = button(frame, "Paste night", 110, readPaste)
  pasteButton:SetPoint("BOTTOMLEFT", 14, 12)
  sortButton = button(frame, "Sort groups", 110, function() LC.Actions.sort(LC.Night.wanted) end)
  sortButton:SetPoint("BOTTOMRIGHT", -14, 12)
  inviteButton = button(frame, "Invite", 110, function()
    if LC.Actions.busy() then return LC.Actions.stop() end
    LC.Actions.invite(Window.missing or {}, LC.Night.raid().size)
  end)
  inviteButton:SetPoint("RIGHT", sortButton, "LEFT", -6, 0)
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

-- Shows text to copy with Ctrl+C.
function Window.showText(text)
  local copy = Window.copy
  if not copy then
    copy = CreateFrame("Frame", "LastCallRaidsCopy", UIParent, "BasicFrameTemplateWithInset")
    copy:SetSize(WIDTH, 320)
    copy:SetPoint("CENTER")
    copy:SetFrameStrata("DIALOG")
    copy:EnableMouse(true)
    table.insert(UISpecialFrames, "LastCallRaidsCopy")
    if copy.TitleText then copy.TitleText:SetText("Press Ctrl+C to copy") end
    copy.scroll, copy.box = textBox(copy)
    copy.scroll:SetPoint("TOPLEFT", 16, -34)
    copy.scroll:SetPoint("BOTTOMRIGHT", -36, 16)
    Window.copy = copy
  end
  copy:Show()
  copy.box:SetText(text)
  copy.box:SetFocus()
  copy.box:HighlightText()
end
