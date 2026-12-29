"""Repassa o argumento recebido ao programa em Node, que anota o que chegou."""
import json
import subprocess
import sys

dados = json.loads(sys.argv[1])
sys.exit(subprocess.run(["node", "item.mjs", json.dumps(dados)]).returncode)
