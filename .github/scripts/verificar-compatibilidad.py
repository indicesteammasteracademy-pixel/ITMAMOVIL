"""Comprueba que todos los elementos que usa app.js existan en el index.html de la app.

Si la web agrega un botón o campo nuevo y la app no lo tiene, app.js fallaría al abrir.
La sincronización se detiene antes de publicar y avisa qué falta.
Uso: python .github/scripts/verificar-compatibilidad.py www/app.js www/index.html
"""
import re
import sys

app = open(sys.argv[1], encoding="utf-8").read()
html = open(sys.argv[2], encoding="utf-8").read()

usados = set(re.findall(r'\$\("([A-Za-z0-9_-]+)"\)', app))
existentes = set(re.findall(r'\bid="([A-Za-z0-9_-]+)"', html))
faltan = sorted(usados - existentes)

if faltan:
    print("::error::app.js usa elementos que no existen en www/index.html: " + ", ".join(faltan))
    print("Agrega esos elementos al index.html de la app (copiándolos del index.html de la web) y vuelve a sincronizar.")
    sys.exit(1)

print(f"OK: los {len(usados)} elementos que usa app.js existen en index.html")
