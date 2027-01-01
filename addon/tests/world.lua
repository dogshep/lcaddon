-- A pretend game, just enough to run the addon outside it. It shows that our code does what we mean.
-- It does not show how WoW Forever behaves, so releases are also checked in the game.
local World = {}

local function widget(world, kind, parent)
  local w = { kind = kind, parent = parent, shown = true, scripts = {}, text = "" }
  local special = {
    SetScript = function(self, name, run) self.scripts[name] = run end,
    SetText = function(self, text) self.text = text end,
    GetText = function(self) return self.text end,
    SetFormattedText = function(self, ...) self.text = string.format(...) end,
    Show = function(self)
      local was = self.shown
      self.shown = true
      if not was and self.scripts.OnShow then self.scripts.OnShow(self) end
    end,
    Hide = function(self) self.shown = false end,
    IsShown = function(self) return self.shown end,
    SetShown = function(self, on) if on then self:Show() else self:Hide() end end,
    SetEnabled = function(self, on) self.enabled = on and true or false end,
    CreateFontString = function(self)
      local text = widget(world, "FontString", self)
      table.insert(world.texts, text)
      return text
    end,
    CreateTexture = function() return widget(world, "Texture") end,
    GetTextWidth = function(self) return #self.text * 7 end,
    GetFrameLevel = function() return 1 end,
    GetHeight = function() return 0 end,
    GetStringHeight = function() return 0 end,
    GetVerticalScroll = function() return 0 end,
    GetVerticalScrollRange = function() return 0 end,
    RegisterEvent = function(self, event)
      world.listeners[event] = world.listeners[event] or {}
      table.insert(world.listeners[event], self)
    end,
    Click = function(self)
      assert(self.enabled ~= false, "this button is off: " .. self.text)
      self.scripts.OnClick(self)
    end,
  }
  return setmetatable(w, {
    __index = function(_, key)
      if special[key] then return special[key] end
      -- Every other method, such as SetPoint, does nothing here. Fields stay nil.
      if type(key) == "string" and key:match("^[A-Z]") and key ~= "TitleText" then
        return function() end
      end
    end,
  })
end

-- online: names that can be invited. Everyone accepts after a second, unless declines[name].
function World.new(player, online)
  local world = {
    clock = 0, timers = {}, listeners = {}, widgets = {}, texts = {}, raid = false, combat = false,
    leader = player, invited = {}, declines = {}, online = {}, moves = 0,
    roles = {}, refuses = {},
    people = { { name = player, group = 1 } },
  }
  for _, name in ipairs(online or {}) do world.online[name] = true end

  function world.fire(event, ...)
    for _, frame in ipairs(world.listeners[event] or {}) do frame.scripts.OnEvent(frame, event, ...) end
  end
  function world.after(seconds, run)
    table.insert(world.timers, { at = world.clock + seconds, run = run, n = #world.timers })
  end
  function world.pass(seconds)
    local finish = world.clock + seconds
    while true do
      local first
      for i, t in ipairs(world.timers) do
        if t.at <= finish and (not first or t.at < world.timers[first].at) then first = i end
      end
      if not first then break end
      local timer = table.remove(world.timers, first)
      world.clock = timer.at
      timer.run()
    end
    world.clock = finish
  end
  local function size(group)
    local n = 0
    for _, p in ipairs(world.people) do if p.group == group then n = n + 1 end end
    return n
  end
  function world.join(name)
    if not world.raid and #world.people >= 5 then return end
    local group = 1
    while size(group) >= 5 do group = group + 1 end
    table.insert(world.people, { name = name, group = group })
    world.fire("GROUP_ROSTER_UPDATE")
  end
  function world.leave(name)
    for i, p in ipairs(world.people) do
      if p.name == name then table.remove(world.people, i) end
    end
    world.fire("GROUP_ROSTER_UPDATE")
  end
  function world.roleOf(name)
    for _, p in ipairs(world.people) do if p.name == name then return p.role or "DAMAGER" end end
  end
  function world.groupOf(name)
    for _, p in ipairs(world.people) do if p.name == name then return p.group end end
  end
  local function person(unit)
    if unit == "NPC" then return world.trading and { name = world.trading } end
    if unit == "player" then return world.people[1] end
    local i = tonumber(unit:match("^party(%d)$"))
    if i then return world.people[i + 1] end
    return world.people[tonumber(unit:match("^raid(%d+)$"))]
  end

  local env = setmetatable({}, { __index = _G })
  env._G = env
  env.time, env.date = os.time, os.date
  env.print = function(text) world.printed = (world.printed or "") .. text .. "\n" end
  env.UIParent, env.UISpecialFrames, env.SlashCmdList = widget(world), {}, {}
  env.RAID_CLASS_COLORS = { MAGE = { r = 0, g = 0, b = 1 } }
  env.RANDOM_ROLL_RESULT = "%s rolls %d (%d-%d)"
  env.ERR_BAD_PLAYER_NAME_S = "Cannot find player '%s'."
  env.ERR_DECLINE_GROUP_S = "%s declines your group invitation."
  env.ERR_ALREADY_IN_GROUP_S = "%s is already in a group."
  env.CreateFont = function() return widget(world, "Font") end
  env.GameTooltip = widget(world, "GameTooltip")
  env.CreateFrame = function(kind, name, parent)
    local w = widget(world, kind, parent)
    table.insert(world.widgets, w)
    if name then env[name] = w end
    return w
  end
  env.C_Timer = { After = world.after }
  env.GetBuildInfo = function() return "1.60.2", "1", "today", 16002 end
  env.InCombatLockdown = function() return world.combat end
  env.IsInInstance = function() return world.instance ~= nil, world.instance or "none" end
  env.IsInRaid = function() return world.raid end
  env.IsInGroup = function() return world.raid or #world.people > 1 or world.formed == true end
  env.UnitIsGroupLeader = function(unit)
    return env.IsInGroup() and person(unit).name == world.leader
  end
  -- assistant: true for the player, or the name of someone else.
  env.UnitIsGroupAssistant = function(unit)
    local a = world.assistant
    return a == true and (unit == nil or unit == "player" or person(unit).name == player)
      or a ~= nil and person(unit) ~= nil and person(unit).name == a
  end
  env.C_Item = {
    GetItemInfo = function(id)
      if id == 278932 then return "Example Blade", "|Hitem:278932::|h[Example Blade]|h" end
    end,
  }
  env.UnitGroupRolesAssigned = function(unit) return person(unit).role or "DAMAGER" end
  env.UnitSetRole = function(unit, role)
    assert(not world.combat, "set a role during a fight")
    local p = person(unit)
    table.insert(world.roles, p.name .. " " .. role)
    if world.stuck or world.refuses[p.name] then return false end
    world.after(0.3, function()
      p.role = role
      world.fire("PLAYER_ROLES_ASSIGNED")
    end)
    return true
  end
  env.UnitExists = function(unit) return person(unit) ~= nil end
  env.UnitIsConnected = function(unit) return not person(unit).offline end
  env.UnitIsVisible = function(unit) return not person(unit).away end
  env.GetTime = function() return world.clock end
  -- buffs: a person's list of { spellId, name, expirationTime }.
  env.C_UnitAuras = {
    GetAuraDataByIndex = function(unit, i) return (person(unit).buffs or {})[i] end,
  }
  env.UnitClass = function() return "Mage", "MAGE" end
  env.GetUnitName = function(unit) return person(unit) and person(unit).name end
  env.GetNumGroupMembers = function() return env.IsInGroup() and #world.people or 0 end
  env.GetRaidRosterInfo = function(i)
    local p = world.people[i]
    if p then
      return p.name, 0, p.group, 60, "Mage", "MAGE", "", true, false, "", p.name == world.looter
    end
  end
  env.issecretvalue = function(value) return world.hidden == true and type(value) == "string" end
  world.said = {}
  world.sent, world.bags, world.trade = {}, {}, {}
  env.C_Container = {
    GetContainerNumSlots = function(bag) return bag == 0 and #world.bags or 0 end,
    GetContainerItemInfo = function(_, slot)
      return world.bags[slot] and { hyperlink = world.bags[slot], isBound = world.bound == true } or nil
    end,
    UseContainerItem = function(_, slot)
      assert(world.trading, "used an item outside a trade")
      if world.stuck then return end
      table.insert(world.trade, world.bags[slot])
    end,
  }
  env.C_TooltipInfo = {
    GetBagItem = function() return { lines = { { leftText = world.tip } } } end,
  }
  env.BIND_TRADE_TIME_REMAINING = "You may trade this item with players that were also eligible to "
    .. "loot this item for the next %s (including time offline)."
  env.GetTradePlayerItemLink = function(i) return world.trade[i] end
  -- A body with master loot: items by slot, and what became of them.
  world.body, world.given = {}, {}
  env.GetNumLootItems = function() return world.bodySize or 0 end
  env.GetLootSlotLink = function(slot) return world.body[slot] end
  env.GetMasterLootCandidate = function(slot, i)
    if world.body[slot] and world.looter == player then
      return world.people[i] and world.people[i].name ~= world.far and world.people[i].name or nil
    end
  end
  env.GiveMasterLoot = function(slot, i)
    if world.refusal then return world.fire("UI_ERROR_MESSAGE", 0, world.refusal) end
    if world.stuck then return end
    local name, link = world.people[i].name, world.body[slot]
    world.after(0.3, function()
      world.body[slot] = nil
      table.insert(world.given, name .. " " .. link:match("%[(.-)%]"))
      if name == player then table.insert(world.bags, link) end
      world.fire("LOOT_SLOT_CLEARED", slot)
    end)
  end
  function world.open(...)
    world.body, world.bodySize = { ... }, select("#", ...)
    world.fire("LOOT_OPENED")
  end
  function world.close()
    world.body, world.bodySize = {}, 0
    world.fire("LOOT_CLOSED")
  end
  function world.roll(name, roll, high)
    world.fire("CHAT_MSG_SYSTEM", ("%s rolls %d (1-%d)"):format(name, roll, high or 100))
  end
  env.C_AddOns = {
    IsAddOnLoaded = function() return false end,
    GetAddOnMetadata = function(name, field)
      for line in io.lines(name .. "/" .. name .. ".toc") do
        local value = line:match("^## " .. field .. ": (.-)%s*$")
        if value then return value end
      end
    end,
  }
  env.ERR_LOOT_MASTER_UNIQUE_ITEM = "Player has too many of that item already"
  env.ERR_TRADE_COMPLETE = "Trade complete."
  env.InitiateTrade = function(unit) world.asked = person(unit).name end
  function world.startTrade(name)
    world.trading, world.trade = name, {}
    world.fire("TRADE_SHOW")
  end
  -- worked: both accepted. The items leave the bags, and the game says so.
  function world.endTrade(worked)
    if worked then
      world.fire("TRADE_ACCEPT_UPDATE", 1, 1)
      for _, link in ipairs(world.trade) do
        for i, bag in ipairs(world.bags) do
          if bag == link then
            table.remove(world.bags, i)
            break
          end
        end
      end
    end
    world.trading, world.trade = nil, {}
    world.fire("TRADE_CLOSED")
    if worked then world.fire("UI_INFO_MESSAGE", 1, "Trade complete.") end
  end
  env.C_ChatInfo = {
    RegisterAddonMessagePrefix = function() end,
    SendAddonMessage = function(prefix, text, where)
      if prefix == "LCRLoot" and not world.locked then
        assert(#text <= 255, "sent a hidden message that is too long")
        if world.radio then world.radio(text) end
        return 0
      end
      table.insert(world.sent, where .. ": " .. text)
      return world.locked and 11 or 0
    end,
    InChatMessagingLockdown = function() return world.locked == true end,
    SendChatMessage = function(text, where)
      assert(not world.locked, "posted while the game blocks it")
      assert(#text <= 255, "posted a line that is too long")
      table.insert(world.said, where .. ": " .. text)
      world.after(0.2, function() world.fire("CHAT_MSG_" .. where, text) end)
    end,
  }
  env.C_PartyInfo = {
    GetLootMethod = function()
      if not world.looter then return 3 end
      for i, p in ipairs(world.people) do
        if p.name == world.looter then return 2, not world.raid and i - 1 or nil end
      end
    end,
    SetLootMethod = function(method, name)
      assert(method == 2, "only Master Looter is ever set")
      if world.stuck then return end
      world.after(0.3, function()
        world.looter = name
        world.fire("PARTY_LOOT_METHOD_CHANGED")
      end)
    end,
    InviteUnit = function(name)
      table.insert(world.invited, name)
      world.formed = true
      world.after(0.3, function()
        if not world.online[name] then
          return world.fire("CHAT_MSG_SYSTEM", ("Cannot find player '%s'."):format(name))
        end
        world.after(1, function()
          if world.declines[name] then
            world.fire("CHAT_MSG_SYSTEM", ("%s declines your group invitation."):format(name))
          else
            world.join(name)
          end
        end)
      end)
    end,
    ConvertToRaid = function()
      world.after(0.4, function()
        world.raid = true
        world.fire("GROUP_ROSTER_UPDATE")
      end)
    end,
  }
  env.SetRaidSubgroup = function(i, group)
    assert(not world.combat, "moved someone during a fight")
    assert(size(group) < 5, "moved someone into a full group")
    world.moves = world.moves + 1
    if world.stuck then return end
    local p = world.people[i]
    world.after(0.3, function()
      p.group = group
      world.fire("GROUP_ROSTER_UPDATE")
    end)
  end
  env.SwapRaidSubgroup = function(i, j)
    assert(not world.combat, "moved someone during a fight")
    world.moves = world.moves + 1
    local a, b = world.people[i], world.people[j]
    world.after(0.3, function()
      a.group, b.group = b.group, a.group
      world.fire("GROUP_ROSTER_UPDATE")
    end)
  end

  -- Loads the addon the way the game does: the files in the .toc, in order.
  local LC = {}
  for line in io.lines("LastCallRaids/LastCallRaids.toc") do
    local file = line:match("^(%w+%.lua)%s*$")
    if file then
      local chunk = assert(loadfile("LastCallRaids/" .. file))
      setfenv(chunk, env)
      chunk("LastCallRaids", LC)
    end
  end
  world.env, world.LC = env, LC

  function world.command(text) env.SlashCmdList.LASTCALLRAIDS(text) end
  local function visible(w)
    return not w or w.shown and visible(w.parent)
  end
  -- "Invite" also finds "Invite 3".
  function world.button(text)
    for _, w in ipairs(world.widgets) do
      local shows = w.text:match("^(Invite) %d+$") or w.text
      if w.kind == "Button" and shows == text and visible(w) then return w end
    end
    error("there is no button called " .. text)
  end
  -- What the list on screen says, one line per row.
  function world.rows()
    local rows = {}
    for _, w in ipairs(world.widgets) do
      if rawget(w, "note") and w.name.text ~= "" and visible(w) then
        rows[#rows + 1] = w.name.text .. (w.note.text ~= "" and (": " .. w.note.text) or "")
      end
    end
    return table.concat(rows, "\n")
  end
  -- The visible row or tile that shows this text.
  function world.row(text)
    for _, w in ipairs(world.widgets) do
      if rawget(w, "note") and w.name.text == text and visible(w) then return w end
    end
    error("there is no row called " .. text .. " in:\n" .. world.rows())
  end
  -- Any other text in the window, such as the count above the groups.
  function world.shows(text)
    for _, w in ipairs(world.texts) do
      if w.text:find(text, 1, true) and visible(w) then return true end
    end
    return false
  end
  function world.paste(text)
    world.button("Paste night"):Click()
    for _, w in ipairs(world.widgets) do if w.kind == "EditBox" then w:SetText(text) end end
    world.button("Read night"):Click()
  end
  return world
end

return World
