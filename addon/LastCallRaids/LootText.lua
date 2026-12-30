-- Writes the awards of one raid as text for the planner. Calls nothing from the game.
-- The format is described in specs/004-in-game-addon/contracts/loot-text.md.
local _, LC = ...

local LootText = {}
LC.LootText = LootText

LootText.DISENCHANTED = "*disenchanted"

local function clean(text)
  return LC.Text.tidy((text:gsub("[;|\r\n]", " ")))
end

-- awards: { id, time, item, name, winner, off, undone }. night and raid are nil if none was pasted.
function LootText.write(awards, night, raid)
  local lines = { "LASTCALL-LOOT;1", ("for;%s;%s"):format(night or "", raid or "") }
  for _, a in ipairs(awards) do
    local fields = a.undone and { "undone", a.id }
      or { "award", a.id, a.time, a.item, clean(a.name), clean(a.winner), a.off and 1 or 0 }
    lines[#lines + 1] = table.concat(fields, ";")
  end
  lines[#lines + 1] = "end;" .. #lines
  return table.concat(lines, "\n")
end
