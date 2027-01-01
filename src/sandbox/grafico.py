"""Gráficos simples do PCode. A página desenha; daqui saem só os números.

    import grafico
    grafico.linha([1, 2, 3], [2, 4, 8], "Dobrando", "tempo (h)", "células")
    grafico.linha([1, 2, 3], {"A": [2, 4, 8], "B": [1, 2, 3]}, "Duas séries")
    grafico.barras(["Ana", "Bia"], [7, 9])
    grafico.pontos([1, 2, 3], [3, 1, 2])
"""


def _envia(tipo, x, y, titulo, eixo_x, eixo_y):
    import json
    import _lab
    x = [v if isinstance(v, (int, float)) and not isinstance(v, bool) else str(v) for v in x]
    series = [{"name": str(n), "y": [float(v) for v in s]} for n, s in (y.items() if isinstance(y, dict) else [("", y)])]
    if not 1 <= len(series) <= 6:
        raise ValueError(f"o gráfico tem {len(series)} séries; pode ter de 1 a 6")
    for s in series:
        if len(x) != len(s["y"]):
            raise ValueError(f"x tem {len(x)} valores e y tem {len(s['y'])}: precisam ter a mesma quantidade")
        if not all(abs(v) <= 1e300 for v in s["y"]):
            raise ValueError("os valores de y precisam ser números finitos")
    pontos = len(x) * len(series)
    if pontos > 5000:
        raise ValueError(f"o gráfico tem {pontos} pontos; o máximo é 5000")
    x = [v if isinstance(v, str) or abs(v) <= 1e300 else str(v) for v in x]
    _lab.chart(json.dumps({"kind": tipo, "x": x, "series": series, "title": str(titulo), "axes": [str(eixo_x), str(eixo_y)]}))


def linha(x, y, titulo="", eixo_x="", eixo_y=""):
    _envia("line", x, y, titulo, eixo_x, eixo_y)


def barras(x, y, titulo="", eixo_x="", eixo_y=""):
    _envia("bars", x, y, titulo, eixo_x, eixo_y)


def pontos(x, y, titulo="", eixo_x="", eixo_y=""):
    _envia("points", x, y, titulo, eixo_x, eixo_y)
