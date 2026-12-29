-- Works out who still needs their role. Calls nothing from the game.
local _, LC = ...

local Roles = {}
LC.Roles = Roles

Roles.names = { TANK = "Tank", HEALER = "Healer", DAMAGER = "Damage" }
-- Tanks go first, so they are marked even if a fight cuts it short.
Roles.order = { "TANK", "HEALER", "DAMAGER" }

local FROM_PLANNER = { tank = "TANK", healer = "HEALER", melee = "DAMAGER", ranged = "DAMAGER" }

-- The game's name for a role from the planner, or nil for one this addon does not know.
function Roles.planned(person)
  return FROM_PLANNER[person.role]
end

-- people: { want, now, set, refused }. want is nil for people whose role is not ours to choose. set is what
-- the role was when the addon last looked after it, so if now is something else, somebody changed it.
-- Returns the next person to change, or nil, and everyone whose changed role stays.
function Roles.next(people)
  local kept, first = {}, nil
  for _, role in ipairs(Roles.order) do
    for _, p in ipairs(people) do
      if p.want == role and p.now ~= role then
        if p.set and p.now ~= p.set then kept[#kept + 1] = p
        elseif not p.refused then first = first or p end
      end
    end
  end
  return first, kept
end
