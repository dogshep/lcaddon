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
-- Faster than this, the game drops messages.
local SAY_EVERY = 0.5

local running

local function say(text)
  Actions.notice = text
  if LC.onChange then LC.onChange() end
end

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
