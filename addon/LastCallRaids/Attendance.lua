-- Notes who is in the raid when a boss dies, so an officer needn't remember it for the planner.
local _, LC = ...

local Attendance = {}
LC.Attendance = Attendance

local KEEP_DAYS = 60
-- Names were readable in every fight we tested, but the game can hide them, so it is worth asking again.
local TRIES, WAIT = 10, 2

local function record(kill, tries)
  local members = LC.Game.members()
  if not members then
    if tries > 1 then LC.Game.after(WAIT, function() record(kill, tries - 1) end) end
    return
  end
  for _, m in ipairs(members) do
    if m.online then kill.names[#kill.names + 1] = m.name end
  end
  local kept = {}
  for _, old in ipairs(LC.Night.db().kills) do
    if old.time > kill.time - KEEP_DAYS * 86400 then kept[#kept + 1] = old end
  end
  kept[#kept + 1] = kill
  LC.Night.db().kills = kept
end

function Attendance.fightEnded(boss, won)
  -- The game says 1 for a kill and 0 for a wipe.
  if LC.Game.isSecret(won) or won ~= 1 then return end
  local night, raid = LC.Night.current(), LC.Night.raid()
  if not raid or not LC.Game.inRaid() then return end
  if LC.Game.isSecret(boss) or not boss then boss = "Boss" end
  record({ time = time(), boss = boss, night = night.id, raid = raid.number, names = {} }, TRIES)
end

function Attendance.kills(night, raid)
  local found = {}
  for _, kill in ipairs(LC.Night.db().kills) do
    if kill.night == night and kill.raid == raid then found[#found + 1] = kill end
  end
  return found
end
