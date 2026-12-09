import json
cat=json.load(open('scripts/catalogo.json'))
def arr(xs): return "array["+",".join("'"+x.replace("'","''")+"'" for x in xs)+"]::text[]" if xs else "'{}'::text[]"
rows=[]
for c in cat:
    midia=[f"/midia/{c['slug']}/0.webp",f"/midia/{c['slug']}/1.webp"]
    rows.append(f"('{c['slug']}','{c['nome'].replace(chr(39),chr(39)*2)}',{arr(c['grupos'])},'{c['tipo']}',{arr(c['como'])},{arr(c['erros'])},{arr(midia)},'Free Exercise DB (domínio público)',{arr(c['alt'])})")
sql="insert into public.exercicios (slug,nome,grupos,tipo,como,erros,midia,midia_credito,alternativas) values\n"+",\n".join(rows)+";\n"
open('supabase/migrations/002_catalogo.sql','w').write(sql)
print(len(sql))
