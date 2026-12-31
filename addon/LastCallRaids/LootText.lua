-- Writes the awards and boss kills of one raid as text for the planner. Calls nothing from the game.
-- The format is described in specs/004-in-game-addon/contracts/loot-text.md.
local _, LC = ...

local LootText = {}
LC.LootText = LootText

LootText.DISENCHANTED = "*disenchanted"

local function clean(text)
  return LC.Text.tidy((text:gsub("[;|\r\n]", " ")))
end

-- awards: { id, time, item, name, winner, off, undone }. night and raid are nil if none was pasted.
-- kills: { time, boss, names }.
function LootText.write(awards, night, raid, kills)
  local lines = { "LASTCALL-LOOT;1", ("for;%s;%s"):format(night or "", raid or "") }
  for _, a in ipairs(awards) do
    local fields = a.undone and { "undone", a.id }
      or { "award", a.id, a.time, a.item, clean(a.name), clean(a.winner), a.off and 1 or 0 }
    lines[#lines + 1] = table.concat(fields, ";")
  end
  for _, kill in ipairs(kills or {}) do
    local fields = { "kill", kill.time, clean(kill.boss) }
    for _, name in ipairs(kill.names) do fields[#fields + 1] = clean(name) end
    lines[#lines + 1] = table.concat(fields, ";")
  end
  lines[#lines + 1] = "end;" .. #lines
  return table.concat(lines, "\n")
end
