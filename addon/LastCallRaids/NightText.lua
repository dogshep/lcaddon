-- Reads the text copied from the planner. Calls nothing from the game.
-- The format is described in specs/004-in-game-addon/contracts/night-text.md.
local _, LC = ...

local NightText = {}
LC.NightText = NightText

local VERSION = 1

-- A name with a question mark is a signup name, so the person cannot be invited by it.
local function person(name, class, spec, role)
  local known = name:sub(1, 1) ~= "?"
  return {
    name = known and name or name:sub(2),
    known = known,
    class = class or "",
    spec = spec or "",
    role = role or "",
  }
end

local READ = {}

function READ.night(night, f)
  night.id, night.title, night.copiedAt = f[2], f[3], f[4]
  -- "sr" or "msos". A planner older than this addon leaves it out.
  night.rule = f[5]
  return f[2] ~= nil and f[3] ~= nil
end

function READ.raid(night, f)
  local number, size = tonumber(f[2]), tonumber(f[4])
  if not number or not f[3] or not size then return false end
  night.raids[#night.raids + 1] =
    { number = number, name = f[3], size = size, sheet = f[5] or "", people = {}, jobs = {} }
  return true
end

READ["in"] = function(night, f)
  local raid = NightText.raid(night, tonumber(f[2]))
  local group = tonumber(f[3])
  if not raid or not group or not f[4] or f[4] == "" then return false end
  local someone = person(f[4], f[5], f[6], f[7])
  someone.group = group
  raid.people[#raid.people + 1] = someone
  return true
end

-- One line is one place in a job. The planner writes a job's places, and a boss's jobs, together.
function READ.job(night, f)
  local raid = NightText.raid(night, tonumber(f[2]))
  if not raid or not f[3] or not f[4] or f[4] == "" then return false end
  local boss = raid.jobs[#raid.jobs]
  if not boss or boss.name ~= f[3] then
    boss = { name = f[3], jobs = {} }
    raid.jobs[#raid.jobs + 1] = boss
  end
  local mark, tip = f[6] or "", f[8] or ""
  local job = boss.jobs[#boss.jobs]
  if not job or job.name ~= f[4] or job.mark ~= mark or job.tip ~= tip then
    job = { name = f[4], mark = mark, tip = tip, places = {} }
    boss.jobs[#boss.jobs + 1] = job
  end
  job.places[#job.places + 1] = {
    turn = tonumber(f[5]),
    person = f[7] and f[7] ~= "" and person(f[7]) or nil,
  }
  return true
end

function READ.bench(night, f)
  if not f[2] or f[2] == "" then return false end
  night.bench[#night.bench + 1] = person(f[2], f[3], f[4], f[5])
  return true
end

function READ.sheet(night, f)
  if not f[2] then return false end
  night.sheets[f[2]] = { readAt = f[3] or "", reserves = {} }
  return true
end

function READ.res(night, f)
  local sheet, item = night.sheets[f[2] or ""], tonumber(f[3])
  if not sheet or not item or not f[4] then return false end
  sheet.reserves[#sheet.reserves + 1] = { item = item, name = f[4] }
  return true
end

function NightText.raid(night, number)
  for _, raid in ipairs(night.raids) do
    if raid.number == number then return raid end
  end
end

-- Returns the night, or nil and what is wrong in words for an officer.
function NightText.read(text)
  local lines = {}
  for line in (text or ""):gsub("\r\n?", "\n"):gmatch("[^\n]+") do
    if line:find("%S") then lines[#lines + 1] = line end
  end
  local first = LC.Text.split(lines[1] or "")
  if first[1] ~= "LASTCALL" then
    return nil, "This is not a night from the planner. Use Copy for addon there, then paste again."
  end
  if (tonumber(first[2]) or 0) > VERSION then
    return nil, "The planner is newer than this addon. Update the addon, then paste again."
  end
  local last = LC.Text.split(lines[#lines])
  if last[1] ~= "end" or tonumber(last[2]) ~= #lines - 1 then
    return nil, "Part of the text is missing. Copy the night again and paste all of it."
  end
  local night = { raids = {}, bench = {}, sheets = {} }
  for i = 2, #lines - 1 do
    local fields = LC.Text.split(lines[i])
    local read = READ[fields[1]]
    -- Newer planners may add kinds of lines, so an unknown one is not a problem.
    if read and not read(night, fields) then
      return nil, ("Line %d could not be read. Copy the night again."):format(i)
    end
  end
  if not night.id or #night.raids == 0 then
    return nil, "There is no raid in this text. Copy the night again."
  end
  return night
end
