-- Names, and splitting text into fields. Calls nothing from the game.
local _, LC = ...

local Text = {}
LC.Text = Text

-- Lua lowers only A to Z. This adds the accented letters used in character names (À to Þ).
local function lowerAccent(byte)
  local code = byte:byte()
  if code >= 128 and code <= 158 and code ~= 151 then return "\195" .. string.char(code + 32) end
  return "\195" .. byte
end

function Text.tidy(text)
  return (text:gsub("%s+", " "):gsub("^ ", ""):gsub(" $", ""))
end

-- What two spellings of the same name have in common.
function Text.key(name)
  return (Text.tidy(name):lower():gsub("\195(.)", lowerAccent))
end

function Text.firstName(name)
  return (Text.tidy(name):match("^%S+")) or ""
end

function Text.split(line)
  local fields = {}
  for field in (line .. ";"):gmatch("([^;]*);") do fields[#fields + 1] = field end
  return fields
end
