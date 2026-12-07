"""Independent stdlib CSV format/provenance fixtures; no product import or numeric formula."""
import csv,io,json,sys
sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")
from datetime import datetime,timedelta,timezone
HEADERS=['assetId','quoteCurrency','startAt','endAt','value','sourceClass','sourceLabel','sourceAsOf']
def instant(day):return (datetime(2026,1,1,tzinfo=timezone.utc)+timedelta(days=day)).strftime('%Y-%m-%dT%H:%M:%SZ')
def decimal(value):return ('-' if value<0 else '')+f'0.{abs(value):02d}'
if len(sys.argv)>1 and sys.argv[1]=='--decode-exports':
    texts=json.load(sys.stdin)
    print(json.dumps([list(csv.reader(io.StringIO(text,newline=''),strict=True)) for text in texts],ensure_ascii=True))
    raise SystemExit(0)
cases=[]
for seed in range(32):
    size=2+seed%3
    header=HEADERS[seed%8:]+HEADERS[:seed%8]
    separator='\r\n' if seed%2 else '\n'
    source='Synthetic, "CSV" Δ ₹ 🧪 '+str(seed)
    logical=[]
    for day in range(1,7):
        for asset in range(size):
            if (seed+day+asset)%5==0:continue
            logical.append({'assetId':f'manual:asset{asset}','quoteCurrency':'USD','startAt':instant(day),'endAt':instant(day+1),'value':decimal((seed+day*7+asset*3)%31-15),'sourceClass':'SYNTHETIC_TEST','sourceLabel':source,'sourceAsOf':instant(20)})
    out=io.StringIO(newline='')
    writer=csv.writer(out,lineterminator=separator,quoting=csv.QUOTE_ALL if seed%3==0 else csv.QUOTE_MINIMAL)
    writer.writerow(header)
    writer.writerows([[row[name] for name in header] for row in logical])
    text=('\ufeff' if seed%7==0 else '')+out.getvalue()
    groups={}
    for row in logical:
        item=groups.setdefault(row['assetId'],{'assetId':row['assetId'],'quoteCurrency':'USD','source':{'sourceClass':'SYNTHETIC_TEST','label':source,'asOf':instant(20)},'observations':[]})
        item['observations'].append({'startAt':row['startAt'],'endAt':row['endAt'],'value':row['value']})
    options={'baseCurrency':'USD','returnBasis':'PRICE_ONLY','periodSeconds':86400,'alignment':'COMMON_INTERVAL_INTERSECTION'}
    request={'schemaVersion':'1','modelId':'manual-aligned-returns','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL',**options,'series':list(groups.values())}
    expected_export=[HEADERS]+[[row[name] for name in HEADERS] for asset in sorted(groups) for row in logical if row['assetId']==asset]
    cases.append({'text':text,'options':options,'expectedRequest':request,'expectedExportRows':expected_export,'records':len(logical),'bom':seed%7==0})
print(json.dumps({'schemaVersion':'1','sourceClass':'SYNTHETIC_TEST','oracle':'Python stdlib csv writer/reader and independent row manifest; no new financial formula','cases':cases},ensure_ascii=True,separators=(',',':')))
