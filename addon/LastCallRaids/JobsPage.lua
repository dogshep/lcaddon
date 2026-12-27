-- The boss jobs page: pick a boss, see who does what, and post it.
local _, LC = ...

local JobsPage = {}
LC.JobsPage = JobsPage

local ROW, PAD = 22, 8
local chosen = 1

function JobsPage.reset()
  chosen = 1
end

function JobsPage.boss()
  local bosses = LC.Night.jobs()
  return bosses[chosen] or bosses[1]
end

-- One pill for each boss, as many to a line as fit.
function JobsPage.drawBosses(canvas, width)
  local pills = canvas.pills or {}
  canvas.pills = pills
  local x, y = 0, 0
  local current = JobsPage.boss()
  for i, boss in ipairs(LC.Night.jobs()) do
    local pill = pills[i] or LC.Look.button(canvas.child, "", 60)
    pills[i] = pill
    pill:SetText(LC.Jobs.bossName(boss))
    pill.setKind(boss == current and "chosen" or "side")
    local wide = math.min(width, (pill:GetTextWidth() or 60) + 24)
    if x > 0 and x + wide > width then x, y = 0, y + 30 end
    pill:SetWidth(wide)
    pill:ClearAllPoints()
    pill:SetPoint("TOPLEFT", x, -y)
    pill:SetScript("OnClick", function()
      chosen = i
      LC.Window.refresh()
    end)
    pill:Show()
    x = x + wide + 6
  end
  for i = #LC.Night.jobs() + 1, #pills do pills[i]:Hide() end
  return y + 36
end

function JobsPage.hide(canvas)
  for _, pill in ipairs(canvas.pills or {}) do pill:Hide() end
end

-- Returns how far down it drew.
function JobsPage.draw(canvas, whoIs, width)
  if #LC.Night.jobs() == 0 then
    canvas.add({ y = 0, header = true, text = "No boss jobs yet." })
    canvas.add({
      y = ROW, header = true, text = "Save them in the planner, then copy and paste the night again.",
    })
    return ROW * 2
  end
  local y = JobsPage.drawBosses(canvas, width)
  for _, job in ipairs(JobsPage.boss().jobs) do
    local lines = 1 + #job.places + (job.tip ~= "" and 1 or 0)
    canvas.add({ y = y, height = lines * ROW + PAD * 2, ground = "card" })
    y = y + PAD
    canvas.add({
      x = 4, y = y, width = width - 8, height = ROW, text = job.name,
      note = job.mark ~= "" and ("on " .. job.mark) or nil, noteColor = "beer",
    })
    y = y + ROW
    for _, place in ipairs(job.places) do
      local name, here = LC.Jobs.place(place, whoIs)
      canvas.add({
        x = 14, y = y, width = width - 18, height = ROW, text = name,
        class = place.person and LC.Night.classOf(place.person) or nil,
        note = place.person and not here and "not in the group" or nil, noteColor = "missing",
      })
      y = y + ROW
    end
    if job.tip ~= "" then
      canvas.add({
        x = 4, y = y, width = width - 8, height = ROW, header = true, text = job.tip, tip = { job.tip },
      })
      y = y + ROW
    end
    y = y + PAD + 8
  end
  return y
end
