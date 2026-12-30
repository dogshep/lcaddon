-- Inviting and sorting, one step at a time. Talks to the game only through LC.Game.
local _, LC = ...

local Actions = { answers = {}, notice = "" }
LC.Actions = Actions

local PARTY_SIZE = 5
local INVITE_EVERY = 0.5
-- An invite that nobody answers ends after about a minute.
local GIVE_UP_AFTER = 75
local MOVE_AGAIN_AFTER = 2
local MOVE_TRIES = 3
local LOOTER_WAIT = 3
local ROLE_AGAIN_AFTER = 2
local ROLE_TRIES = 2
-- If the game refuses this many before it takes any, it will refuse the rest too.
local ROLE_REFUSALS = 3
-- Faster than this, the game drops messages.
local SAY_EVERY = 0.5

local running

local function say(text)
  Actions.notice = text
  if LC.onChange then LC.onChange() end
end
Actions.say = say

function Actions.busy()
  return running ~= nil
end

function Actions.stop(text)
  running = nil
  say(text or "Stopped.")
end

-- Runs step again and again until it returns nil. It returns the seconds to wait before the next time.
local function loop(step)
  local mine = {}
  running = mine
  local function turn()
    if running ~= mine then return end
    local wait = step()
    if wait and running == mine then LC.Game.after(wait, turn) end
  end
  turn()
end

-- people: who should be in the group. raidSize: how many people the raid is for.
function Actions.invite(people, raidSize)
  local Game, key = LC.Game, LC.Text.key
  if running then return end
  if Game.inGroup() and not Game.isLeader() then
    return say("Only the group leader can invite.")
  end
  local queue, unknown = {}, 0
  for _, person in ipairs(people) do
    if person.known then queue[#queue + 1] = person.name else unknown = unknown + 1 end
  end
  if #queue == 0 then
    return say(unknown > 0 and "The planner has no in-game name for the people who are missing."
      or "Nobody is missing.")
  end

  local sent, waiting, waited, asked = 0, {}, 0, false
  for _, name in ipairs(queue) do Actions.answers[key(name)] = nil end
  Actions.onAnswer = function(name) waiting[name] = nil end

  local function finish()
    local text = ("Invited %d."):format(sent)
    if unknown > 0 then
      text = text .. (" %d have no in-game name yet, so invite them yourself."):format(unknown)
    end
    if Game.inRaid() then
      text = text .. " Check the loot method, because a new group starts with Group Loot."
    end
    Actions.stop(text)
  end

  loop(function()
    local members = Game.members()
    if not members then
      say("Waiting for the fight to end.")
      return 2
    end
    local here = {}
    for _, member in ipairs(members) do here[key(member.name)] = true end
    for name in pairs(waiting) do
      if here[key(name)] then waiting[name] = nil end
    end
    while queue[1] and here[key(queue[1])] do table.remove(queue, 1) end
    if not queue[1] then return finish() end

    if not Game.inRaid() then
      if raidSize > PARTY_SIZE and #members > 1 then
        if not asked or waited >= MOVE_AGAIN_AFTER then
          Game.makeRaid()
          asked, waited = true, 0
        end
        waited = waited + INVITE_EVERY
        say("Turning the group into a raid…")
        return INVITE_EVERY
      end
      local open = 0
      for _ in pairs(waiting) do open = open + 1 end
      if #members + open >= PARTY_SIZE then
        waited = waited + INVITE_EVERY
        if waited > GIVE_UP_AFTER then
          return Actions.stop("Nobody has joined yet. Press Invite again when people are ready.")
        end
        say("Waiting for the first person to join…")
        return INVITE_EVERY
      end
    end

    local name = table.remove(queue, 1)
    waiting[name] = true
    waited = 0
    sent = sent + 1
    Actions.waitingFor = waiting
    Game.invite(name)
    say(("Inviting… %d left."):format(#queue))
    return INVITE_EVERY
  end)
end

-- Called for every system message, to learn what became of an invite.
function Actions.heard(message)
  for name in pairs(Actions.waitingFor or {}) do
    local answer = LC.Game.inviteAnswer(message, name)
    if answer then
      Actions.answers[LC.Text.key(name)] = answer
      if Actions.onAnswer then Actions.onAnswer(name) end
      if LC.onChange then LC.onChange() end
      return
    end
  end
end

-- Posts lines to the group. When the game blocks that, it shows them to copy instead.
function Actions.post(lines)
  local Game = LC.Game
  if running then return end
  if not Game.inGroup() then return say("Join a group first, then post the jobs.") end
  local sent = 0
  loop(function()
    if Game.chatBlocked() then
      LC.Window.showText(table.concat(lines, "\n", sent + 1))
      return Actions.stop("The game does not let addons post here. Copy the text into chat yourself.")
    end
    sent = sent + 1
    Game.say(lines[sent])
    if sent == #lines then return Actions.stop("Posted.") end
    say("Posting…")
    return SAY_EVERY
  end)
end

-- Makes someone in the group the Master Looter, then checks that the game did it.
function Actions.masterLooter(name)
  local Game, key = LC.Game, LC.Text.key
  if running then return end
  if not Game.inGroup() then return say("Master Looter needs a group.") end
  if not Game.isLeader() then return say("Only the group leader can choose the Master Looter.") end
  if Game.inCombat() then return say("Choose the Master Looter after the fight.") end
  local chosen
  for _, member in ipairs(Game.members() or {}) do
    if key(member.name) == key(name) then chosen = member.name end
  end
  if not chosen then
    return say(("%s is not in the group. Use the first and last name."):format(name))
  end
  Game.setMasterLooter(chosen)
  local waited = 0
  loop(function()
    local _, now = Game.masterLooter()
    if now and key(now) == key(chosen) then
      return Actions.stop(("%s is the Master Looter."):format(chosen))
    end
    if waited >= LOOTER_WAIT then
      return Actions.stop(("The game did not make %s the Master Looter."):format(chosen))
    end
    waited = waited + 0.5
    say("Changing the Master Looter…")
    return 0.5
  end)
end

-- wanted(members) returns { index, group, want } for everyone in the raid.
function Actions.sort(wanted)
  local Game = LC.Game
  if running then return end
  if not Game.inRaid() then return say("Groups can be sorted once this is a raid.") end
  if not Game.canMove() then return say("Only the raid leader or an assistant can move people.") end
  if Game.inCombat() then
    return say("The game blocks moves during a fight. Press Sort groups again after it.")
  end

  local moved, last, tries, since = 0, nil, 0, 0
  loop(function()
    if Game.inCombat() then
      return Actions.stop("A fight started. Press Sort groups again after it.")
    end
    local members = Game.members()
    if not members or not Game.canMove() then
      return Actions.stop("Sorting stopped. Press Sort groups to continue.")
    end
    local step = LC.Groups.next(wanted(members))
    if not step then
      return Actions.stop(moved == 0 and "Everyone is already in their group."
        or "Everyone is in their group.")
    end
    -- Until the game has made the last move, the next step comes out the same.
    local name
    for _, member in ipairs(members) do
      if member.index == step.index then name = member.name end
    end
    local what = ("%s>%s"):format(name or step.index, step.group or ("swap" .. step.with))
    if what == last then
      since = since + 0.25
      if since < MOVE_AGAIN_AFTER then return 0.25 end
      tries = tries + 1
      if tries >= MOVE_TRIES then
        return Actions.stop(("The game did not move %s. Move them by hand."):format(name or "someone"))
      end
    else
      moved, last, tries = moved + 1, what, 0
    end
    since = 0
    if step.group then Game.moveToGroup(step.index, step.group)
    else Game.swap(step.index, step.with) end
    say("Sorting groups…")
    return 0.25
  end)
end

-- "Anna, Bo, Cy and 2 more", so a long list still fits in the window.
local function firstNames(people)
  local names = {}
  for i = 1, math.min(3, #people) do names[i] = LC.Text.firstName(people[i].member.name) end
  local text = table.concat(names, ", ")
  return #people > 3 and ("%s and %d more"):format(text, #people - 3) or text
end

local function rolesBlocked()
  local Game = LC.Game
  if not Game.inGroup() then return "Roles need a group." end
  if not Game.canSetRoles() then return "Only the leader or an assistant can set roles." end
  if Game.inCombat() then return "The game blocks roles during a fight. Try again after it." end
end

-- Gives everyone their role, one at a time. only: the one member to do it for, or nil for everyone.
local function setRoles(only)
  local Game, Night, key = LC.Game, LC.Night, LC.Text.key
  local set, refused, isRefused = 0, {}, {}
  local last, tries, since = nil, 0, 0

  local function finish(kept)
    local parts = {}
    if set > 0 then parts[1] = set == 1 and "Set 1 role." or ("Set %d roles."):format(set)
    elseif #refused == 0 and #kept == 0 then
      parts[1] = only and "They already have that role." or "Everyone already has their role."
    end
    if #kept > 0 then parts[#parts + 1] = ("Changed by hand, so left alone: %s."):format(firstNames(kept)) end
    if #refused > 0 then
      parts[#parts + 1] = ("The game refused %s. Set that by hand."):format(firstNames(refused))
    end
    return Actions.stop(table.concat(parts, " "))
  end

  loop(function()
    if Game.inCombat() then return Actions.stop("A fight started. Set the roles again after it.") end
    local members = Game.members()
    if not members or not Game.canSetRoles() then
      return Actions.stop("Setting roles stopped. Try again.")
    end
    local people = {}
    for _, p in ipairs(Night.roles(members)) do
      local name = key(p.member.name)
      if p.want and (not only or name == key(only)) then
        if not p.now then return Actions.stop("The game hides roles right now. Try again later.") end
        if p.now == p.want then
          if last == name then set, last = set + 1, nil end
          Night.roleSeen(name, p.now)
        end
        p.refused = isRefused[name]
        people[#people + 1] = p
      end
    end
    if #people == 0 then return Actions.stop("Nobody on the roster is here yet.") end

    local p, kept = LC.Roles.next(people)
    if not p then return finish(kept) end
    local name = key(p.member.name)
    if name == last then
      since = since + 0.25
      if since < ROLE_AGAIN_AFTER then return 0.25 end
      tries = tries + 1
      if tries >= ROLE_TRIES then
        isRefused[name], last = true, nil
        refused[#refused + 1] = p
        -- A role someone sets by hand from here on is their choice.
        if only then Night.pickRole(name, nil) end
        Night.roleSeen(name, p.now)
        if set == 0 and #refused >= ROLE_REFUSALS then return finish(kept) end
        return 0
      end
    else
      last, tries = name, 0
    end
    since = 0
    Game.setRole(p.member, p.want)
    say("Setting roles…")
    return 0.25
  end)
end

function Actions.roles()
  if running then return end
  local problem = rolesBlocked()
  if problem then return say(problem) end
  setRoles()
end

-- Gives one person another role than the planned one, which Set roles then keeps.
function Actions.pickRole(name, role)
  if running then return end
  local problem = rolesBlocked()
  if problem then return say(problem) end
  LC.Night.pickRole(name, role)
  setRoles(name)
end

local LOOTER_ANSWER = "Master Looter: "
local ANSWER_AGAIN_AFTER = 10
-- Long enough for another copy's answer to arrive before the next copy would speak.
local ANSWER_FIRST, ANSWER_STEP = 1, 0.5
local asked, answered

-- Every copy waits a different time, so the first one answers and the others see that and stay silent.
local function answerDelay()
  local Game, key = LC.Game, LC.Text.key
  if Game.isLeader() then return 0 end
  local me, before = Game.nameOf("player"), 0
  if not me then return end
  for _, member in ipairs(Game.members() or {}) do
    if key(member.name) < key(me) then before = before + 1 end
  end
  return ANSWER_FIRST + before * ANSWER_STEP
end

-- Called for every line in raid and party chat. !ml asks who the Master Looter is.
function Actions.groupChat(message)
  local Game = LC.Game
  if Game.isSecret(message) or not message then return end
  if message:sub(1, #LOOTER_ANSWER) == LOOTER_ANSWER then
    local mine = {}
    asked, answered = nil, mine
    Game.after(ANSWER_AGAIN_AFTER, function() if answered == mine then answered = nil end end)
    return
  end
  if asked or answered or not message:lower():match("^%s*!ml%s*$") then return end
  local delay = answerDelay()
  if not delay then return end
  local mine = {}
  asked = mine
  Game.after(delay, function()
    if asked ~= mine then return end
    asked = nil
    if Game.chatBlocked() or not Game.inGroup() then return end
    local on, name = Game.masterLooter()
    if on and not name then return end
    Game.say(LOOTER_ANSWER .. (on and name or "nobody, it is off"))
  end)
end
