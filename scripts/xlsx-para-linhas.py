"""Converte o .xlsx da agenda em [{nome, linhas}] no mesmo formato que o SheetJS
entrega no navegador (raw, sem cellDates): datas como número serial do Excel e
horas como fração do dia. Uso: python scripts/xlsx-para-linhas.py ARQUIVO.xlsx SAIDA.json"""
import datetime, json, sys
import openpyxl

BASE = datetime.datetime(1899, 12, 30)

def valor(v):
    if isinstance(v, datetime.datetime):
        d = v - BASE
        return d.days + d.seconds / 86400
    if isinstance(v, datetime.time):
        return (v.hour * 3600 + v.minute * 60 + v.second) / 86400
    return v

wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
abas = [{"nome": ws.title, "linhas": [[valor(c) for c in r] for r in ws.iter_rows(values_only=True)]}
        for ws in wb.worksheets]
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(abas, f, ensure_ascii=False)
print(len(abas), "abas")
