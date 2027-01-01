-- The neon look: colors, and the parts every page is made of.
local _, LC = ...

local Look = {}
LC.Look = Look

local ART = "Interface\\AddOns\\LastCallRaids\\Art\\"
local SCROLL_STEP = 40

Look.color = {
  neon = { 1, 0.35, 0.39 }, beer = { 1, 0.84, 0.37 }, foam = { 0.96, 0.95, 0.92 },
  quiet = { 0.77, 0.71, 0.69 }, missing = { 1, 0.69, 0.71 }, line = { 0.27, 0.21, 0.22 },
}
-- What is behind a line of text.
local GROUND = {
  plain = { 0.12, 0.09, 0.10 }, card = { 0.10, 0.075, 0.08 }, missing = { 0.23, 0.08, 0.10 },
  move = { 0.20, 0.16, 0.06 },
}

-- Button text needs font objects, because the game puts the button's own font back on every hover.
local function font(name, from, color)
  local f = CreateFont(name)
  f:CopyFontObject(from)
  f:SetTextColor(unpack(color))
  return f
end
local lightText = font("LastCallRaidsLight", GameFontHighlight, Look.color.foam)
local quietText = font("LastCallRaidsQuiet", GameFontHighlight, Look.color.quiet)
local beerText = font("LastCallRaidsBeer", GameFontHighlight, Look.color.beer)
local darkText = font("LastCallRaidsDark", GameFontHighlight, { 0.14, 0.10, 0 })
darkText:SetShadowOffset(0, 0)

-- Stretches a picture over a frame without stretching its corners. out: how far it reaches past the
-- frame, for the glow. Returns a function that colors it.
function Look.slice(frame, picture, corner, out)
  local xs = { { "LEFT", -out }, { "LEFT", corner - out }, { "RIGHT", out - corner }, { "RIGHT", out } }
  local ys = { { "TOP", out }, { "TOP", out - corner }, { "BOTTOM", corner - out }, { "BOTTOM", -out } }
  local cuts, parts = { 0, 0.25, 0.75, 1 }, {}
  for row = 1, 3 do
    for col = 1, 3 do
      local part = frame:CreateTexture(nil, "BACKGROUND")
      part:SetTexture(ART .. picture)
      part:SetTexCoord(cuts[col], cuts[col + 1], cuts[row], cuts[row + 1])
      part:SetPoint("TOPLEFT", frame, ys[row][1] .. xs[col][1], xs[col][2], ys[row][2])
      part:SetPoint("BOTTOMRIGHT", frame, ys[row + 1][1] .. xs[col + 1][1], xs[col + 1][2], ys[row + 1][2])
      parts[#parts + 1] = part
    end
  end
  return function(color, alpha)
    for _, part in ipairs(parts) do part:SetVertexColor(color[1], color[2], color[3], alpha or 1) end
  end
end

function Look.label(parent, from)
  local text = parent:CreateFontString(nil, "OVERLAY", from or "GameFontHighlight")
  text:SetJustifyH("LEFT")
  return text
end

function Look.logo(parent, size)
  local logo = parent:CreateTexture(nil, "ARTWORK")
  logo:SetTexture(ART .. "Logo.tga")
  logo:SetSize(size, size)
  return logo
end

function Look.title(parent, text)
  local title = Look.label(parent, "GameFontNormalLarge")
  -- If the font file is missing, the game's own font stays.
  title:SetFont(ART .. "TiltNeon.ttf", 24, "")
  title:SetTextColor(unpack(Look.color.neon))
  title:SetText(text)
  return title
end

local KINDS = {
  main = { ground = { 1, 0.84, 0.37 }, over = { 1, 0.92, 0.62 }, font = darkText },
  side = { ground = { 0.24, 0.18, 0.19 }, over = { 0.36, 0.28, 0.29 }, font = lightText },
  chosen = { ground = { 0.38, 0.31, 0.12 }, over = { 0.38, 0.31, 0.12 }, font = beerText },
  text = { font = quietText },
  open = { font = beerText },
}

-- kind: main for the one thing to do next, side for the rest, chosen for the picked one of several,
-- text for a button without a ground, and open for the tab you are on.
function Look.button(parent, text, width, onClick, kind)
  local b = CreateFrame("Button", nil, parent)
  b:SetSize(width, 26)
  b.paint = Look.slice(b, "Round.tga", 8, 0)
  function b.setKind(to)
    b.style = KINDS[to]
    b.paint(b.style.ground or Look.color.foam, b.style.ground and 1 or 0)
    b:SetNormalFontObject(b.style.font)
    b:SetHighlightFontObject(kind == "text" and beerText or b.style.font)
    b:SetDisabledFontObject(quietText)
  end
  b.setKind(kind or "side")
  b:SetText(text)
  b:SetScript("OnClick", onClick)
  b:SetScript("OnEnter", function() if b.style.over then b.paint(b.style.over) end end)
  b:SetScript("OnLeave", function() if b.style.ground then b.paint(b.style.ground) end end)
  return b
end

-- A box that scrolls with the mouse wheel. The bar only shows where you are.
function Look.scroller(parent)
  local scroll = CreateFrame("ScrollFrame", nil, parent)
  local bar = scroll:CreateTexture(nil, "OVERLAY")
  bar:SetColorTexture(Look.color.beer[1], Look.color.beer[2], Look.color.beer[3], 0.6)
  bar:SetWidth(3)
  local function place()
    local range, height = scroll:GetVerticalScrollRange() or 0, scroll:GetHeight() or 0
    bar:SetShown(range > 1 and height > 0)
    if range <= 1 or height <= 0 then return end
    local size = math.max(20, height * height / (height + range))
    bar:SetHeight(size)
    bar:ClearAllPoints()
    bar:SetPoint("TOPRIGHT", scroll, "TOPRIGHT", 9, -(height - size) * scroll:GetVerticalScroll() / range)
  end
  scroll:EnableMouseWheel(true)
  scroll:SetScript("OnMouseWheel", function(_, turn)
    local to = scroll:GetVerticalScroll() - turn * SCROLL_STEP
    scroll:SetVerticalScroll(math.max(0, math.min(to, scroll:GetVerticalScrollRange())))
    place()
  end)
  scroll:SetScript("OnScrollRangeChanged", function()
    -- A shorter list must not stay scrolled past its end.
    if scroll:GetVerticalScroll() > scroll:GetVerticalScrollRange() then
      scroll:SetVerticalScroll(scroll:GetVerticalScrollRange())
    end
    place()
  end)
  return scroll
end

-- A text box that scrolls, for pasting and copying long text.
function Look.textBox(parent, width)
  local scroll = Look.scroller(parent)
  local box = CreateFrame("EditBox", nil, scroll)
  box:SetMultiLine(true)
  box:SetAutoFocus(false)
  box:SetMaxLetters(0)
  box:SetFontObject(ChatFontNormal)
  box:SetWidth(width)
  box:SetScript("OnEscapePressed", box.ClearFocus)
  scroll:SetScrollChild(box)
  scroll:EnableMouse(true)
  scroll:SetScript("OnMouseDown", function() box:SetFocus() end)
  return scroll, box
end

local function showTip(line)
  if not line.tip then return end
  GameTooltip:SetOwner(line, "ANCHOR_RIGHT")
  GameTooltip:SetText(line.tip[1])
  for i = 2, #line.tip do GameTooltip:AddLine(line.tip[i], 1, 1, 1, true) end
  GameTooltip:Show()
end

local function makeLine(parent)
  local line = CreateFrame("Button", nil, parent)
  line.paint = Look.slice(line, "Round.tga", 6, 0)
  line.name = Look.label(line)
  line.name:SetPoint("LEFT", 8, 0)
  line.name:SetWordWrap(false)
  line.note = Look.label(line, "GameFontHighlightSmall")
  line.note:SetPoint("LEFT", line.name, "RIGHT", 6, 0)
  line.note:SetJustifyH("RIGHT")
  line.note:SetWordWrap(false)
  line.detail = Look.label(line, "GameFontHighlightSmall")
  line.detail:SetTextColor(unpack(Look.color.quiet))
  line.detail:SetPoint("TOPLEFT", 8, -25)
  line.detail:SetWordWrap(false)
  line.action = Look.button(line, "Invite", 64, function() line.onButton() end)
  line.action:SetHeight(20)
  line.action:SetPoint("RIGHT", -3, 0)
  line:SetScript("OnEnter", function()
    if line.onClick then line.paint(KINDS.side.over) end
    showTip(line)
  end)
  line:SetScript("OnLeave", function()
    line.repaint()
    GameTooltip:Hide()
  end)
  return line
end

-- Draws lines of text inside a scroller, and uses the same frames again for the next drawing.
function Look.canvas(scroll, width)
  local canvas = { child = CreateFrame("Frame", nil, scroll), lines = {}, used = 0 }
  canvas.child:SetSize(width, 1)
  scroll:SetScrollChild(canvas.child)

  function canvas.clear()
    canvas.used = 0
  end

  -- x, y, width, height: y counts down from the top. text, class (colors the text), header, note,
  -- noteColor, ground (a name from GROUND), button, buttonKind and onButton, onClick, tip (a list of
  -- lines), detail (a second, smaller line).
  function canvas.add(x)
    canvas.used = canvas.used + 1
    local line = canvas.lines[canvas.used] or makeLine(canvas.child)
    canvas.lines[canvas.used] = line
    line:ClearAllPoints()
    line:SetPoint("TOPLEFT", x.x or 0, -x.y)
    line:SetSize(x.width or width, x.height or 22)
    -- A card lies behind the lines on it.
    line:SetFrameLevel(canvas.child:GetFrameLevel() + (x.ground == "card" and 1 or 2))
    line.repaint = function() line.paint(GROUND[x.ground] or GROUND.plain, x.ground and 1 or 0) end
    line.repaint()
    line.name:SetText(x.text or "")
    local class = x.class and RAID_CLASS_COLORS[x.class:upper()]
    local color = x.header and Look.color.quiet or Look.color.foam
    if class then color = { class.r, class.g, class.b } end
    line.name:SetTextColor(unpack(color))
    line.name:ClearAllPoints()
    if x.detail then line.name:SetPoint("TOPLEFT", 8, -7)
    else line.name:SetPoint("LEFT", 8, 0) end
    line.detail:SetText(x.detail or "")
    line.detail:SetWidth((x.width or width) - 84)
    line.note:SetText(x.note or "")
    line.note:SetTextColor(unpack(Look.color[x.noteColor or "quiet"]))
    line.note:ClearAllPoints()
    line.note:SetPoint("LEFT", line.name, "RIGHT", 6, 0)
    if x.button then line.note:SetPoint("RIGHT", line.action, "LEFT", -6, 0)
    else line.note:SetPoint("RIGHT", line, "RIGHT", -8, 0) end
    line.action.setKind(x.buttonKind or "side")
    line.action:SetText(x.button or "")
    line.action:SetShown(x.button ~= nil)
    line.onButton, line.onClick, line.tip = x.onButton, x.onClick, x.tip
    line:SetScript("OnClick", x.onClick)
    line:EnableMouse(x.onClick ~= nil or x.tip ~= nil)
    line:Show()
    return line
  end

  function canvas.finish(height)
    for i = canvas.used + 1, #canvas.lines do canvas.lines[i]:Hide() end
    canvas.child:SetHeight(math.max(1, height))
  end
  return canvas
end
