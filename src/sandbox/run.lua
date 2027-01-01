-- What stands between the page and the program: it runs the main file and says where it failed. Its own names are gone before.
local finish, chart, main = __lab_end, __lab_chart, __lab_main
__lab_end, __lab_chart, __lab_main = nil, nil, nil
-- What it writes comes before what it asks, in the order it was written.
io.stdout:setvbuf("no")
package.path = "./?.lua;./?/init.lua"
package.cpath = ""
package.preload.grafico = function()
  local g = {}
  local function text(s) return '"' .. tostring(s):gsub('[%c"\\]', function(c) return string.format("\\u%04x", c:byte()) end) .. '"' end
  local function list(t, numbers)
    local out = {}
    for i, v in ipairs(t) do
      local n = numbers and tonumber(v) or (type(v) == "number" and v)
      if numbers and not n then error("os valores de y precisam ser números", 4) end
      if n and not (n > -1e300 and n < 1e300) then if numbers then error("os valores de y precisam ser números finitos", 4) end n = nil end
      out[i] = n and string.format("%.14g", n) or text(v)
    end
    return "[" .. table.concat(out, ",") .. "]"
  end
  local function draw(kind)
    return function(x, y, title)
      if #x ~= #y then error("x e y precisam ter a mesma quantidade de valores", 2) end
      local wrong = chart('{"kind":"' .. kind .. '","x":' .. list(x) .. ',"y":' .. list(y, true) .. ',"title":' .. text(title or "") .. "}")
      if wrong then error(wrong, 2) end
    end
  end
  g.linha, g.barras, g.pontos = draw("line"), draw("bars"), draw("points")
  return g
end
arg = { [0] = main }
local program, why = loadfile(main)
local kind = "syntax"
if program then
  kind = "error"
  local ok, failed = xpcall(program, function(m)
    if type(m) ~= "string" then m = (getmetatable(m) or {}).__tostring and tostring(m) or ("(error object is a " .. type(m) .. " value)") end
    -- The last lines are this file, not the student's.
    return (debug.traceback(m, 2):gsub("\n%s*%[C%]: in function 'xpcall'.*$", ""))
  end)
  why = not ok and failed or nil
end
io.stdout:flush()
if why then io.stderr:write(why, "\n") io.stderr:flush() finish(kind, why) else finish(nil) end
