-- One boss's jobs as lines for raid chat. Calls nothing from the game.
local _, LC = ...

local Jobs = {}
LC.Jobs = Jobs

-- The game cuts or refuses longer messages. This counts bytes, and accented letters take two.
local LONGEST = 255

function Jobs.bossName(boss)
  return boss.name ~= "" and boss.name or "Whole raid"
end

-- whoIs(person) returns the name to use and whether they are in the group.
function Jobs.place(place, whoIs)
  local turn = place.turn and (place.turn .. ". ") or ""
  if not place.person then return turn .. "open", false end
  local name, here = whoIs(place.person)
  return turn .. name, here
end

-- Cuts text into messages between words, or inside a word that is too long by itself.
function Jobs.wrap(text)
  local lines = {}
  while #text > LONGEST do
    local cut = LONGEST
    while cut > 1 and text:sub(cut + 1, cut + 1) ~= " " do cut = cut - 1 end
    if cut == 1 then
      cut = LONGEST
      -- Bytes 128 to 191 continue a letter, so the next message cannot start with one.
      while text:byte(cut + 1) >= 128 and text:byte(cut + 1) < 192 do cut = cut - 1 end
    end
    lines[#lines + 1] = text:sub(1, cut)
    text = LC.Text.tidy(text:sub(cut + 1))
  end
  lines[#lines + 1] = text
  return lines
end

function Jobs.lines(boss, whoIs)
  local lines = { "Jobs for " .. (boss.name ~= "" and boss.name or "the whole raid") .. ":" }
  for _, job in ipairs(boss.jobs) do
    local names = {}
    for i, place in ipairs(job.places) do
      local name, here = Jobs.place(place, whoIs)
      names[i] = name .. (place.person and not here and " (not here)" or "")
    end
    -- Chat turns {skull} into the raid mark.
    local text = (job.mark ~= "" and ("{%s} "):format(job.mark:lower()) or "")
      .. job.name .. ": " .. table.concat(names, ", ")
      .. (job.tip ~= "" and (". " .. job.tip) or "")
    for _, line in ipairs(Jobs.wrap(text)) do lines[#lines + 1] = line end
  end
  return lines
end
