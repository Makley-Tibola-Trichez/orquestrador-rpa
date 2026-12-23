import json
import os
import sys

with open(os.environ["RPA_PARAMETROS_ARQUIVO"], encoding="utf-8") as arquivo:
    parametros = json.load(arquivo)

print("Execução", os.environ["RPA_EXECUCAO_ID"])
print("Python usado:", sys.executable)
print("Parâmetros:", parametros)
print('@rpa {"tipo":"itens","quantidade":1}')
