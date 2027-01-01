// Examples of the PCode, written for it. The titles are texts of the interface (src/locales/*/tasks.json, `ex.<id>`); the code is
// in Portuguese, as the lessons are.
import type { LanguageId } from '../../lib/code/languages.ts';
export interface Example { id: string; language: LanguageId; files: readonly (readonly [string, string])[]; input?: string }
const one = (id: string, language: LanguageId, path: string, text: string, more: Partial<Example> = {}): Example => ({ id, language, files: [[path, `${text.trim()}\n`]], ...more });
const lua = (id: string, text: string, more: Partial<Example> = {}) => one(id, 'lua', 'principal.lua', text, more);
const py = (id: string, text: string, more: Partial<Example> = {}) => one(id, 'python', 'principal.py', text, more);

export const EXAMPLES: readonly Example[] = [
  py('py.mean', `
notas = [7.5, 8.0, 6.5, 9.0]
media = sum(notas) / len(notas)

print(f"Média: {media:.2f}")
print("Maior nota:", max(notas))

for posicao, nota in enumerate(notas, start=1):
    situacao = "acima" if nota > media else "até"
    print(f"Prova {posicao}: {nota} ({situacao} da média)")
`),
  py('py.input', `
# O que o programa lê vem do campo Entrada, uma linha por vez.
nome = input("Seu nome: ")
ano = int(input("Ano em que nasceu: "))

print(f"{nome}, em 2050 você fará {2050 - ano} anos.")
`, { input: 'Ana\n2009\n' }),
  one('py.orbit', 'python', 'orbita.py', `
# Órbita circular: a gravidade é a força que curva o caminho.
#   G·M·m / r² = m·v² / r   e daí   v = √(G·M / r)
import math
import grafico

G = 6.674e-11      # constante gravitacional, em N·m²/kg²
MASSA = 5.972e24   # massa da Terra, em kg
RAIO = 6.371e6     # raio médio da Terra, em m


def velocidade(altitude_km):
    r = RAIO + altitude_km * 1000
    return math.sqrt(G * MASSA / r)


def periodo_min(altitude_km):
    r = RAIO + altitude_km * 1000
    return 2 * math.pi * r / velocidade(altitude_km) / 60


print(f"Velocidade orbital: {velocidade(400):.0f} m/s")
print(f"Uma volta a 400 km: {periodo_min(400):.0f} min")

altitudes = list(range(200, 2001, 50))
grafico.linha(altitudes, [velocidade(h) for h in altitudes], "Velocidade de uma órbita circular", "altitude (km)", "velocidade (m/s)")
`),
  one('py.fall', 'python', 'queda.py', `
# Uma bola cai com e sem a resistência do ar.
# O arrasto cresce com o quadrado da velocidade: a = g - k·v²
# A conta avança em passos curtos (método de Euler): é uma aproximação.
import math
import grafico

g = 9.81                     # m/s²
massa, raio = 0.145, 0.0366  # kg e m, perto dos de uma bola de beisebol
ar, forma = 1.225, 0.47      # densidade do ar (kg/m³) e coeficiente de uma esfera
k = 0.5 * ar * forma * math.pi * raio ** 2 / massa


def queda(k, duracao=8, passo=0.01):
    v, velocidades = 0.0, []
    for i in range(round(duracao / passo) + 1):
        if i % 20 == 0:
            velocidades.append(v)
        v += (g - k * v * v) * passo
    return velocidades


com_ar, sem_ar = queda(k), queda(0)
tempos = [i * 0.2 for i in range(len(com_ar))]

print(f"Depois de 8 s, com ar: {com_ar[-1]:.1f} m/s")
print(f"Depois de 8 s, sem ar: {sem_ar[-1]:.1f} m/s")
print(f"Velocidade limite: {math.sqrt(g / k):.1f} m/s")
grafico.linha(tempos, {"sem ar": sem_ar, "com ar": com_ar}, "Queda de uma bola", "tempo (s)", "velocidade (m/s)")
`),
  py('py.math', `
import grafico


def f(x):
    return x**2 - 4 * x + 3


pontos = [x / 4 for x in range(-4, 21)]
grafico.linha(pontos, [f(x) for x in pontos], "y = x² - 4x + 3", "x", "y")

raizes = [x for x in pontos if f(x) == 0]
print("Raízes encontradas:", raizes)
`),
  py('py.count', `
from collections import Counter
import grafico

texto = """No meio do caminho da escola há uma ponte,
e no meio da ponte há um rio que ninguém vê parar."""

letras = Counter(c for c in texto.lower() if c.isalpha())
comuns = letras.most_common(8)

for letra, vezes in comuns:
    print(letra, "#" * vezes, vezes)

grafico.barras([l for l, _ in comuns], [v for _, v in comuns], "Letras mais comuns", "letra", "vezes")
`),
  { id: 'py.modules', language: 'python', files: [['principal.py', 'from geometria import Retangulo, Circulo\n\nformas = [Retangulo(3, 4), Circulo(2)]\n\nfor forma in formas:\n    print(f"{forma.nome}: área {forma.area():.2f}")\n'], ['geometria.py', 'import math\n\n\nclass Retangulo:\n    nome = "Retângulo"\n\n    def __init__(self, base, altura):\n        self.base = base\n        self.altura = altura\n\n    def area(self):\n        return self.base * self.altura\n\n\nclass Circulo:\n    nome = "Círculo"\n\n    def __init__(self, raio):\n        self.raio = raio\n\n    def area(self):\n        return math.pi * self.raio**2\n']] },

  lua('lua.hello', `
local function saudacao(nome)
  return "Olá, " .. nome .. "!"
end

print(saudacao("Paulex Edu"))
`),
  lua('lua.variables', `
-- local cria uma variável que só existe neste bloco.
local cidade = "Recife"
local ano, mes = 2026, "março"

print(cidade, ano, mes)

-- Trocar dois valores não precisa de uma terceira variável.
local a, b = 1, 2
a, b = b, a
print("a =", a, "b =", b)

do
  local cidade = "Belém"
  print("dentro do bloco:", cidade)
end
print("fora do bloco:", cidade)
`),
  lua('lua.types', `
local valores = { 42, 3.5, "texto", true, print, {} }

for _, valor in ipairs(valores) do
  print(type(valor), tostring(valor):sub(1, 9))
end

print(type(nil))
-- Números inteiros e com vírgula são do mesmo tipo, com subtipos.
print(math.type(42), math.type(3.5), 10 / 2, 10 // 2)
`),
  lua('lua.operators', `
print("soma", 7 + 2, "resto", 7 % 2, "potência", 2 ^ 10)
print("divisão", 7 / 2, "divisão inteira", 7 // 2)
print("junta textos: " .. "Lua" .. " " .. 5)
print("tamanho", #"PUC-Rio", #{ 10, 20, 30 })

-- and e or devolvem um dos valores: servem de valor padrão.
local apelido = nil
print("Olá, " .. (apelido or "visitante"))
print(1 ~= 2, not true)
`),
  lua('lua.conditions', `
local function conceito(nota)
  if nota >= 9 then
    return "excelente"
  elseif nota >= 7 then
    return "bom"
  elseif nota >= 5 then
    return "em progresso"
  else
    return "vale rever"
  end
end

for _, nota in ipairs({ 9.5, 7, 5.5, 3 }) do
  print(nota, conceito(nota))
end
`),
  lua('lua.loops', `
for i = 1, 5 do
  io.write(i * i, " ")
end
print()

for i = 10, 0, -5 do
  io.write(i, " ")
end
print()

local n, passos = 27, 0
while n ~= 1 do
  n = n % 2 == 0 and n // 2 or 3 * n + 1
  passos = passos + 1
end
print("27 chega a 1 em " .. passos .. " passos")

local senha = 0
repeat
  senha = senha + 7
until senha % 5 == 0
print("primeiro múltiplo de 7 e de 5:", senha)
`),
  lua('lua.functions', `
-- Uma função pode devolver mais de um valor.
local function divide(a, b)
  return a // b, a % b
end
local quociente, resto = divide(17, 5)
print(quociente, resto)

-- E lembrar do que havia onde nasceu.
local function contador()
  local total = 0
  return function()
    total = total + 1
    return total
  end
end
local proximo = contador()
print(proximo(), proximo(), proximo())

local function soma(...)
  local s = 0
  for _, v in ipairs({ ... }) do s = s + v end
  return s
end
print(soma(1, 2, 3, 4))
`),
  lua('lua.tables', `
-- A tabela é a única estrutura de Lua: serve de lista e de dicionário.
local frutas = { "caju", "manga", "açaí" }
table.insert(frutas, "umbu")
table.sort(frutas)
print(#frutas, table.concat(frutas, ", "))

local capital = { PE = "Recife", PA = "Belém", RS = "Porto Alegre" }
capital.AM = "Manaus"
capital.RS = nil

local siglas = {}
for sigla in pairs(capital) do siglas[#siglas + 1] = sigla end
table.sort(siglas)
for _, sigla in ipairs(siglas) do print(sigla, capital[sigla]) end
`),
  lua('lua.metatables', `
-- A metatabela diz o que fazer com operações que a tabela não conhece.
local Vetor = {}
Vetor.__index = Vetor

function Vetor.novo(x, y)
  return setmetatable({ x = x, y = y }, Vetor)
end
function Vetor.__add(a, b) return Vetor.novo(a.x + b.x, a.y + b.y) end
function Vetor.__eq(a, b) return a.x == b.x and a.y == b.y end
function Vetor.__tostring(v) return "(" .. v.x .. ", " .. v.y .. ")" end
function Vetor:tamanho() return math.sqrt(self.x ^ 2 + self.y ^ 2) end

local a, b = Vetor.novo(1, 2), Vetor.novo(2, 2)
print(tostring(a + b), (a + b):tamanho())
print(a + b == Vetor.novo(3, 4))
`),
  lua('lua.coroutines', `
-- Uma corrotina para no meio e depois continua de onde estava.
local function fibonacci(ate)
  return coroutine.wrap(function()
    local a, b = 0, 1
    while a <= ate do
      coroutine.yield(a)
      a, b = b, a + b
    end
  end)
end
for n in fibonacci(100) do io.write(n, " ") end
print()

local tarefa = coroutine.create(function(nome)
  print(nome .. ": começou")
  local resposta = coroutine.yield("esperando")
  print(nome .. ": recebeu " .. resposta)
end)
print(coroutine.resume(tarefa, "tarefa"))
coroutine.resume(tarefa, "uma resposta")
print(coroutine.status(tarefa))
`),
  lua('lua.game', `
-- Um passo de jogo de cada vez: ler, atualizar, desenhar.
local mapa = { "########", "#..#..x#", "#.##.#.#", "#......#", "########" }
local jogador = { x = 2, y = 2 }
local passos = { d = { 1, 0 }, a = { -1, 0 }, s = { 0, 1 }, w = { 0, -1 } }

local function casa(x, y) return mapa[y]:sub(x, x) end
local function desenha()
  for y, linha in ipairs(mapa) do
    if y == jogador.y then linha = linha:sub(1, jogador.x - 1) .. "@" .. linha:sub(jogador.x + 1) end
    print(linha)
  end
end

desenha()
for tecla in (io.read() or ""):gmatch(".") do
  local p = passos[tecla]
  if p and casa(jogador.x + p[1], jogador.y + p[2]) ~= "#" then
    jogador.x, jogador.y = jogador.x + p[1], jogador.y + p[2]
  end
end
print()
desenha()
print(casa(jogador.x, jogador.y) == "x" and "Você chegou!" or "Ainda não: mude os passos em Entrada.")
`, { input: 'ssddddwwd\n' }),
  lua('lua.automation', `
-- Lê uma lista de tarefas (campo Entrada) e monta um resumo.
local por_pessoa, total = {}, 0

for linha in io.lines() do
  local pessoa, tarefa, minutos = linha:match("^(.-);(.-);(%d+)$")
  if pessoa then
    por_pessoa[pessoa] = (por_pessoa[pessoa] or 0) + tonumber(minutos)
    total = total + tonumber(minutos)
  else
    print("linha ignorada: " .. linha)
  end
end

local nomes = {}
for nome in pairs(por_pessoa) do nomes[#nomes + 1] = nome end
table.sort(nomes)
for _, nome in ipairs(nomes) do
  print(("%-8s %3d min"):format(nome, por_pessoa[nome]))
end
print(("%-8s %3d min"):format("Total", total))
`, { input: 'Ana;revisar texto;30\nBento;montar cartaz;45\nAna;imprimir;10\nsem formato\n' }),

  one('js.list', 'javascript', 'principal.js', `
const livros = [
  { titulo: 'Contos do rio', paginas: 180 },
  { titulo: 'Mapa das estrelas', paginas: 240 },
  { titulo: 'O jardim de vidro', paginas: 96 },
];

const longos = livros.filter((livro) => livro.paginas > 100);
const total = livros.reduce((soma, livro) => soma + livro.paginas, 0);

console.log(longos.map((livro) => livro.titulo).join(', '));
console.log('Páginas ao todo:', total);
console.table(livros);
`),
  one('js.async', 'javascript', 'principal.js', `
const espera = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

async function prepara(nome, ms) {
  console.log(nome + ': começou');
  await espera(ms);
  console.log(nome + ': pronto');
  return ms;
}

const tempos = await Promise.all([prepara('massa', 300), prepara('molho', 200), prepara('mesa', 100)]);
console.log('Demorou como o mais longo:', Math.max(...tempos), 'ms');
`),
  { id: 'js.modules', language: 'javascript', files: [['principal.js', "import { celsius, fahrenheit } from './temperatura.js';\n\nfor (const c of [0, 25, 100]) {\n  console.log(`${c} °C = ${fahrenheit(c)} °F`);\n}\nconsole.log(`212 °F = ${celsius(212)} °C`);\n"], ['temperatura.js', 'export const fahrenheit = (c) => (c * 9) / 5 + 32;\nexport const celsius = (f) => ((f - 32) * 5) / 9;\n']] },
  one('ts.types', 'typescript', 'principal.ts', `
type Situacao = 'a fazer' | 'fazendo' | 'feita';

interface Tarefa {
  titulo: string;
  situacao: Situacao;
  minutos?: number;
}

const tarefas: Tarefa[] = [
  { titulo: 'Ler o capítulo 2', situacao: 'feita', minutos: 40 },
  { titulo: 'Resolver a lista', situacao: 'fazendo' },
];

function resumo(lista: Tarefa[]): string {
  const feitas = lista.filter((t) => t.situacao === 'feita');
  return \`\${feitas.length} de \${lista.length} feitas\`;
}

console.log(resumo(tarefas));
// Troque 'feita' por 'pronta' e veja o que Problemas diz.
`),
  one('ts.generics', 'typescript', 'principal.ts', `
class Pilha<T> {
  #itens: T[] = [];
  empilha(item: T): void { this.#itens.push(item); }
  desempilha(): T | undefined { return this.#itens.pop(); }
  get tamanho(): number { return this.#itens.length; }
}

const pratos = new Pilha<string>();
pratos.empilha('fundo');
pratos.empilha('raso');
console.log(pratos.desempilha(), pratos.tamanho);
`),
  { id: 'web.counter', language: 'web', files: [['index.html', '<!doctype html>\n<html lang="pt-BR">\n  <head>\n    <meta charset="utf-8">\n    <title>Contador</title>\n    <link rel="stylesheet" href="estilo.css">\n  </head>\n  <body>\n    <h1>Quantas vezes?</h1>\n    <button id="contar">Contar</button>\n    <p id="total">0</p>\n    <script src="pagina.js"></script>\n  </body>\n</html>\n'], ['estilo.css', 'body {\n  font-family: system-ui, sans-serif;\n  margin: 2rem;\n}\n\nbutton {\n  padding: 0.6rem 1.2rem;\n  font: inherit;\n}\n\n#total {\n  font-size: 3rem;\n  font-variant-numeric: tabular-nums;\n}\n'], ['pagina.js', "const total = document.querySelector('#total');\nlet cliques = 0;\n\ndocument.querySelector('#contar').addEventListener('click', () => {\n  cliques += 1;\n  total.textContent = cliques;\n  console.log('cliques:', cliques);\n});\n"]] },
  { id: 'web.layout', language: 'web', files: [['index.html', '<!doctype html>\n<html lang="pt-BR">\n  <head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width">\n    <title>Horta da escola</title>\n    <link rel="stylesheet" href="estilo.css">\n  </head>\n  <body>\n    <header><h1>Horta da escola</h1></header>\n    <main>\n      <article><h2>Alface</h2><p>Colher em 40 dias.</p></article>\n      <article><h2>Tomate</h2><p>Precisa de apoio para crescer.</p></article>\n      <article><h2>Couve</h2><p>Regar pela manhã.</p></article>\n    </main>\n  </body>\n</html>\n'], ['estilo.css', '/* Troque a largura da prévia e veja as colunas se reorganizarem. */\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n  background: #f4f7f2;\n}\n\nheader {\n  padding: 1.5rem;\n  background: #15965d;\n  color: #fff;\n}\n\nmain {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));\n  gap: 1rem;\n  padding: 1.5rem;\n}\n\narticle {\n  padding: 1rem;\n  background: #fff;\n  border: 1px solid #cdd8c8;\n}\n']] },
  one('sql.select', 'sql', 'principal.sql', `
-- Dados inventados, criados aqui mesmo a cada execução.
create table alunos (id integer primary key, nome text, turma text, nota real);

insert into alunos (nome, turma, nota) values
  ('Ana', 'A', 8.5), ('Bento', 'A', 6.0), ('Clara', 'B', 9.0),
  ('Davi', 'B', 7.5), ('Elisa', 'B', 5.5);

select nome, nota from alunos where nota >= 7 order by nota desc;

select turma, count(*) as alunos, round(avg(nota), 2) as media
from alunos
group by turma
order by turma;
`),
  one('sql.join', 'sql', 'principal.sql', `
create table autores (id integer primary key, nome text not null);
create table livros (id integer primary key, titulo text not null, autor integer references autores (id));

insert into autores (nome) values ('Lia Prado'), ('Otto Reis'), ('Nina Sá');
insert into livros (titulo, autor) values ('Contos do rio', 1), ('Mapa das estrelas', 1), ('O jardim de vidro', 2);

-- Só autores que têm livro.
select livros.titulo, autores.nome as autor
from livros
join autores on autores.id = livros.autor
order by livros.titulo;

-- Todos os autores, mesmo sem livro.
select autores.nome, count(livros.id) as livros
from autores
left join livros on livros.autor = autores.id
group by autores.id
order by livros desc, autores.nome;
`),
  one('sql.update', 'sql', 'principal.sql', `
create table estoque (item text primary key, quantidade integer not null check (quantidade >= 0));
insert into estoque values ('lápis', 40), ('caderno', 12), ('régua', 7);

update estoque set quantidade = quantidade - 5 where item = 'lápis';
delete from estoque where quantidade < 10;
insert into estoque values ('borracha', 30);

select * from estoque order by item;
`),
  one('rust.match', 'rust', 'principal.rs', `
enum Forma {
    Circulo(f64),
    Retangulo { base: f64, altura: f64 },
}

fn area(forma: &Forma) -> f64 {
    match forma {
        Forma::Circulo(raio) => std::f64::consts::PI * raio * raio,
        Forma::Retangulo { base, altura } => base * altura,
    }
}

fn main() {
    let formas = [Forma::Circulo(2.0), Forma::Retangulo { base: 3.0, altura: 4.0 }];
    for forma in &formas {
        println!("{:.2}", area(forma));
    }
}
`),
  one('go.channels', 'go', 'principal.go', `
package main

import "fmt"

func soma(numeros []int, canal chan<- int) {
	total := 0
	for _, n := range numeros {
		total += n
	}
	canal <- total
}

func main() {
	numeros := []int{1, 2, 3, 4, 5, 6}
	canal := make(chan int)
	go soma(numeros[:3], canal)
	go soma(numeros[3:], canal)
	fmt.Println(<-canal + <-canal)
}
`),
  one('c.pointers', 'c', 'principal.c', `
#include <stdio.h>

void troca(int *a, int *b) {
    int guardado = *a;
    *a = *b;
    *b = guardado;
}

int main(void) {
    int x = 1, y = 2;
    troca(&x, &y);
    printf("x = %d, y = %d\\n", x, y);
    return 0;
}
`),
  one('cpp.vector', 'cpp', 'principal.cpp', `
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> notas{7, 9, 5, 8};
    std::sort(notas.begin(), notas.end());
    for (int nota : notas) std::cout << nota << ' ';
    std::cout << '\\n';
}
`),
  one('julia.vectors', 'julia', 'principal.jl', `
f(x) = x^2 - 4x + 3

xs = 0:0.5:4
for (x, y) in zip(xs, f.(xs))
    println("f($x) = $y")
end
`),
];
/** What the Laboratório and the start screen have under scientific computing. */
export const SCIENCE: readonly string[] = ['py.orbit', 'py.fall', 'py.math', 'py.mean', 'py.count'];
