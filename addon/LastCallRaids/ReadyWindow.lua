-- The small list that opens at a ready check, for the raid leader and assistants.
local _, LC = ...

local ReadyWindow = {}
LC.ReadyWindow = ReadyWindow

local Look = LC.Look
local WIDTH, HEIGHT, EDGE = 340, 320, 14
local INSIDE = WIDTH - 2 * EDGE
-- People eat and drink during a ready check, so the list is read again while it is open.
local AGAIN = 3

local frame, body, text, tellButton, opensButton
local result, looking

local function opens()
  return not LC.Night.db().readyOff
end

local function draw()
  local members = LC.Game.inGroup() and LC.Game.members()
  result = members and LC.Ready.check(LC.Night.readiness(members)) or nil
  local lines = result and LC.Ready.lines(result)
    or { LC.Game.inGroup() and "The game hides names right now." or "Join a group first." }
  if result and not LC.Night.current() then
    lines[#lines + 1] = ""
    lines[#lines + 1] = "Paste the night to check elixirs too."
  end
  text:SetText(table.concat(lines, "\n"))
  body:SetHeight(math.max(1, text:GetStringHeight() or 1))
  tellButton:SetShown(result ~= nil and #LC.Ready.chat(result) > 0)
  opensButton:SetText(opens() and "At ready checks: on" or "At ready checks: off")
end

local function build()
  frame = LC.Window.neonBox("LastCallRaidsReady", WIDTH, HEIGHT)
  frame:SetFrameStrata("HIGH")
  frame:SetPoint("CENTER", UIParent, "CENTER", 300, 60)
  local title = Look.title(frame, "Ready?")
  title:SetPoint("TOPLEFT", EDGE, -12)

  local scroll = Look.scroller(frame)
  scroll:SetPoint("TOPLEFT", EDGE, -48)
  scroll:SetPoint("BOTTOMRIGHT", -EDGE, 48)
  body = CreateFrame("Frame", nil, scroll)
  body:SetSize(INSIDE, 1)
  scroll:SetScrollChild(body)
  text = Look.label(body)
  text:SetPoint("TOPLEFT", 0, 0)
  text:SetWidth(INSIDE)
  text:SetJustifyV("TOP")
  text:SetSpacing(4)

  opensButton = Look.button(frame, "", 160, function()
    LC.Night.db().readyOff = opens() or nil
    draw()
  end)
  opensButton:SetPoint("BOTTOMLEFT", EDGE, 14)
  tellButton = Look.button(frame, "Tell the raid", 120, function()
    draw()
    if LC.Actions.busy() then
      return text:SetText("The addon is busy. Try again in a moment.\n\n" .. text:GetText())
    end
    if result then LC.Actions.post(LC.Ready.chat(result)) end
  end, "main")
  tellButton:SetPoint("BOTTOMRIGHT", -EDGE, 14)
  frame:Hide()
end

local function keepLooking()
  local mine = {}
  looking = mine
  local function again()
    if looking ~= mine or not frame:IsShown() or LC.Game.inCombat() then return end
    draw()
    LC.Game.after(AGAIN, again)
  end
  LC.Game.after(AGAIN, again)
end

function ReadyWindow.show()
  if not frame then build() end
  frame:Show()
  draw()
  keepLooking()
end

function ReadyWindow.readyCheck()
  if opens() and LC.Game.canMove() and not LC.Game.inCombat() then ReadyWindow.show() end
end

-- A fight started, and the list would be in the way.
function ReadyWindow.close()
  if frame then frame:Hide() end
end
