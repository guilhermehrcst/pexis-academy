// The way through Lua, the language made in Brazil: eight parts, each with programs to read and run (examples.ts) and exercises to
// solve (tasks.ts). The words are texts of the interface (src/locales/*/tasks.json, `trail.<id>.*`).
export interface Part { id: 'basics' | 'variables' | 'functions' | 'tables' | 'metatables' | 'coroutines' | 'automation' | 'games'; examples: readonly string[]; tasks: readonly string[] }
export const TRAIL: readonly Part[] = [
  { id: 'basics', examples: ['lua.hello', 'lua.types', 'lua.operators'], tasks: ['lua-greet'] },
  { id: 'variables', examples: ['lua.variables', 'lua.conditions'], tasks: ['lua-swap'] },
  { id: 'functions', examples: ['lua.functions', 'lua.loops'], tasks: ['lua-even'] },
  { id: 'tables', examples: ['lua.tables'], tasks: ['lua-count'] },
  { id: 'metatables', examples: ['lua.metatables'], tasks: ['lua-vector'] },
  { id: 'coroutines', examples: ['lua.coroutines'], tasks: ['lua-generator'] },
  { id: 'automation', examples: ['lua.automation'], tasks: ['lua-report'] },
  { id: 'games', examples: ['lua.game'], tasks: ['lua-move'] },
];
