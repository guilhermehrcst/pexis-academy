"""Gráficos simples do Code Lab. A página desenha; daqui saem só os números.

    import grafico
    grafico.linha([1, 2, 3], [2, 4, 8], "Dobrando")
    grafico.barras(["Ana", "Bia"], [7, 9])
    grafico.pontos([1, 2, 3], [3, 1, 2])
"""


def _envia(tipo, x, y, titulo):
    import json
    import _lab
    x = [v if isinstance(v, (int, float)) and not isinstance(v, bool) else str(v) for v in x]
    y = [float(v) for v in y]
    if len(x) != len(y):
        raise ValueError(f"x tem {len(x)} valores e y tem {len(y)}: precisam ter a mesma quantidade")
    _lab.chart(json.dumps({"kind": tipo, "x": x, "y": y, "title": str(titulo)}))


def linha(x, y, titulo=""):
    _envia("line", x, y, titulo)


def barras(x, y, titulo=""):
    _envia("bars", x, y, titulo)


def pontos(x, y, titulo=""):
    _envia("points", x, y, titulo)
