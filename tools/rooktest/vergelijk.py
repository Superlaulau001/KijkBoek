# Vergelijk twee rooktest-uitvoeren: python3 tools/rooktest/vergelijk.py <ref.json> <uit.json>
import json,sys
a=json.load(open(sys.argv[1]));b=json.load(open(sys.argv[2]))
n=0
for k in a:
  if a[k]!=b.get(k):
    n+=1;print('VERSCHIL',k);sa=json.dumps(a[k],ensure_ascii=False);sb=json.dumps(b.get(k),ensure_ascii=False)
    i=next((i for i in range(min(len(sa),len(sb))) if sa[i]!=sb[i]),min(len(sa),len(sb)))
    print('  oud:',sa[max(0,i-80):i+120]);print('  nieuw:',sb[max(0,i-80):i+120])
for k in b:
  if k not in a: print('NIEUW',k)
print(n,'verschillen')
