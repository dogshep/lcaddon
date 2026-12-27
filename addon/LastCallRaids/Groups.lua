-- Works out how to put everyone in their planned group. Calls nothing from the game.
local _, LC = ...

local Groups = {}
LC.Groups = Groups

local GROUP_SIZE = 5

-- members: { index, group, want } for everyone in the raid. want is nil for people not on the roster.
-- Returns the next step, or nil when nothing is left to do:
--   { index = 7, group = 2 } moves one person to a group with room
--   { index = 7, with = 12 } swaps two people
-- Each step puts one more person in place and moves nobody out of their place, so repeating this
-- always ends. Asking again after every step also copes with people who join or leave meanwhile.
function Groups.next(members)
  local size = {}
  for _, m in ipairs(members) do size[m.group] = (size[m.group] or 0) + 1 end

  for _, m in ipairs(members) do
    if m.want and m.want ~= m.group then
      if (size[m.want] or 0) < GROUP_SIZE then return { index = m.index, group = m.want } end
      local other
      for _, o in ipairs(members) do
        if o.group == m.want and o.want ~= o.group then
          -- Best is someone who belongs in the group that this person leaves.
          if o.want == m.group then
            other = o
            break
          end
          other = other or o
        end
      end
      if other then return { index = m.index, with = other.index } end
    end
  end
end
