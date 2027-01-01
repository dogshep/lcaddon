-- Written by `npm run addon:lists` from the planner's game data. Do not edit it here.
local _, LC = ...

local g1 = { name = "agility elixir", hidden = false, spells = { 17538, 11334, 1250918 } }
local g2 = { name = "strength elixir", hidden = false, spells = { 16323, 11405, 1250986 } }
local g3 = { name = "attack power elixir", hidden = false, spells = { 16329, 17038, 17038 } }
local g4 = { name = "health elixir", hidden = false, spells = { 1250920, 1250931 } }
local g5 = { name = "spell power elixir", hidden = true, spells = { 17539, 11390 } }
local g6 = { name = "Elixir of Holy Power", hidden = true, spells = { 1310077 } }
local g7 = { name = "Greater Cleric's Elixir", hidden = true, spells = { 1250926 } }
local g8 = { name = "mana regeneration elixir", hidden = true, spells = { 1250948, 24363 } }
local g9 = { name = "Elixir of Nature Power", hidden = false, spells = { 1250972 } }
local g10 = { name = "Elixir of Shadow Power", hidden = false, spells = { 11474 } }

LC.Consumes = {}

LC.Consumes.flasks = { 17626, 17627, 17628, 17629, 1293740, 1293741, 1293742, 1293743 }

-- The elixirs each spec needs, by class and spec.
LC.Consumes.elixirs = {
  ["Warrior"] = {
    ["Fury"] = { g1, g2, g3 },
    ["Arms"] = { g1, g2, g3 },
    ["Protection"] = { g4, g1, g2 },
  },
  ["Paladin"] = {
    ["Protection"] = { g4, g5, g6 },
    ["Retribution"] = { g5, g6, g1 },
    ["Holy"] = { g7, g8 },
  },
  ["Druid"] = {
    ["Guardian"] = { g4, g1, g2 },
    ["Feral"] = { g1, g2, g3 },
    ["Balance"] = { g5, g9 },
    ["Restoration"] = { g7, g8 },
  },
  ["Rogue"] = {
    ["Assassination"] = { g1, g2, g3 },
    ["Combat"] = { g1, g2, g3 },
    ["Subtlety"] = { g1, g2, g3 },
  },
  ["Hunter"] = {
    ["Beast Mastery"] = { g1, g3 },
    ["Marksmanship"] = { g1, g3 },
    ["Survival"] = { g1, g2, g3 },
  },
  ["Shaman"] = {
    ["Enhancement"] = { g1, g2, g3, g5 },
    ["Elemental"] = { g5, g9 },
    ["Restoration"] = { g7, g8 },
  },
  ["Mage"] = {
    ["Arcane"] = { g5 },
    ["Fire"] = { g5 },
    ["Frost"] = { g5 },
  },
  ["Warlock"] = {
    ["Affliction"] = { g5, g10 },
    ["Demonology"] = { g5, g10 },
    ["Destruction"] = { g5, g10 },
  },
  ["Priest"] = {
    ["Shadow"] = { g5, g10 },
    ["Holy"] = { g7, g8 },
    ["Discipline"] = { g7, g8 },
    ["Smite"] = { g5, g6 },
  },
}
