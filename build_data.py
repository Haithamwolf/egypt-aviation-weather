import csv,json,re
R=''
# Alexandria is HEAX since September 2025; OurAirports still files it under the old code
rd=lambda f:list(csv.DictReader(open(R+f,encoding='utf-8').read().replace('"HEBA"','"HEAX"').splitlines(keepends=True)))
idx=open('index.html',encoding='utf-8').read()
A=re.search(r'^const A=\[.*$',idx,re.M)[0]
EG={m[0]:(m[1],m[2]) for m in re.findall(r"\['(HE[A-Z]{2})','([^']+)','([^']+)'",A)}
CC={c['code']:c['name'] for c in rd('countries.csv')}
BIZ='LFPB EGGW EGLF EGKB KTEB KVNY KHPN KOPF KPBI LIRA LEMD LSZH LFMN OMDW OERK LSGG EDDB UUWW LTBA'.split()
MIL=re.compile(r'air ?base|air force|\bAFB\b|\bAAF\b|naval|army|military|\bRAF\b|\bNAS\b',re.I)
rows=rd('airports.csv');rwy={}
for r in rd('runways.csv'):
    if r['closed']!='1' and not r['le_ident'].startswith('H'): rwy.setdefault(r['airport_ident'],[]).append(r)
keep={}
for a in rows:
    i=a['ident']
    if not re.fullmatch('[A-Z]{4}',i): continue
    if a['iso_country']=='EG': ok=i in EG          # Egypt: civil list only, never military fields
    else: ok=i in BIZ or (a['type'] in('large_airport','medium_airport') and a['scheduled_service']=='yes' and not MIL.search(a['name']))
    if ok: keep[i]=a
nav=rd('navaids.csv');mv={};NV={};VOR=[]
for n in nav:
    i=n['associated_airport'];lat,lon=float(n['latitude_deg'] or 0),float(n['longitude_deg'] or 0)
    if n['magnetic_variation_deg']: mv.setdefault(i,float(n['magnetic_variation_deg']))
    k=float(n['frequency_khz'] or 0)
    if i in keep: NV.setdefault(i,[]).append([n['type']+' '+n['ident'],f'{k/1000:.2f} MHz' if 'VOR' in n['type'] else f'{k:.0f} kHz'])
    if 'VOR' in n['type'] and (n['iso_country']!='EG' or i in EG): VOR.append([n['ident'],round(lat,2),round(lon,2)])
def head(r):
    h=r['le_heading_degT']
    if h: return round(float(h))
    d=re.match(r'\d+',r['le_ident']); return int(d[0])*10 if d else None
AP,RW={},{}
for i,a in keep.items():
    rs=rwy.get(i,[]); city=EG[i][0] if i in EG else a['municipality']
    var=mv.get(i)
    if var is None:  # nearest navaid-equipped airport
        near=[(abs(float(x['latitude_deg'])-float(a['latitude_deg']))+abs(float(x['longitude_deg'])-float(a['longitude_deg'])),float(x['magnetic_variation_deg'])) for x in nav if x['magnetic_variation_deg'] and abs(float(x['latitude_deg'] or 99)-float(a['latitude_deg']))<6]
        var=min(near)[1] if near else 0
    AP[i]=[a['name'],city,CC.get(a['iso_country'],a['iso_country']),round(float(a['latitude_deg']),3),round(float(a['longitude_deg']),3),int(float(a['elevation_ft'] or 0)),round(var,1),max([int(r['length_ft'] or 0) for r in rs]+[0])]
    w=[[r['le_ident'],r['he_ident'],head(r)] for r in rs if head(r) is not None]
    if w: RW[i]=w
FQ={}
for x in rd('airport-frequencies.csv'):
    i=x['airport_ident']
    if i in keep and float(x['frequency_mhz'] or 0)<=137 and x['type'] in('ATIS','TWR','APP','GND','DEP','CLD','DEL','ARR','RDO','INFO','AFIS'): FQ.setdefault(i,[]).append([x['type'],x['frequency_mhz']+' MHz'])
# civil helipads for pinned points: allowlist of civil names, never military/government ones
HCIV=re.compile(r'hospital|medical|clinic|hotel|resort|universit|platform|petrol|oil|marina|stadium|water|pump',re.I)
HMIL=re.compile(r'milit|armed|naval|navy|army|air ?force|air ?base|defen|guard|police|royal|palace|embassy|ministry|barracks|armou?red|\bbase\b|\bRAF\b|nato',re.I)
HP=[[a['name'],round(float(a['latitude_deg']),4),round(float(a['longitude_deg']),4)] for a in rows if a['type']=='heliport' and a['iso_country'] in 'EG SA AE JO KW QA OM BH LB CY GR TR IQ SD LY'.split() and HCIV.search(a['name']) and not HMIL.search(a['name'])]
assert HP and not any(HMIL.search(h[0]) for h in HP)
LAND=[]
for f in json.load(open('land.geojson'))['features']:
    g=f['geometry'];polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for p in polys:
        out=[]
        for x,y in p[0]:
            q=[round(x,1),round(y,1)]
            if not out or abs(q[0]-out[-1][0])+abs(q[1]-out[-1][1])>=0.25: out.append(q)
        if len(out)>5: LAND.append(out)
NV['HECA']=[x for x in NV.get('HECA',[]) if x[0] not in ('NDB ALI','NDB MKT')]  # withdrawn 24 Dec 2026 (AIRAC 05/26)
json.dump({'ap':AP,'rw':RW,'fq':FQ,'nv':NV,'vor':VOR,'land':LAND,'hp':HP},open('fldata.json','w'),separators=(',',':'),ensure_ascii=False)
assert set(EG)<=set(AP),set(EG)-set(AP)
assert all(i in EG for i in AP if i.startswith('HE'))
print(len(AP),len(RW),len(VOR),len(LAND),'LFPB' in AP,'KJFK' in AP,AP['KJFK'],AP['HECA'])
# every other 4-letter civil airport abroad, only loaded by the home page when a typed code is not in the list above
json.dump({a['ident']:[a['name'],a['municipality'],CC.get(a['iso_country'],a['iso_country']),round(float(a['latitude_deg']),3),round(float(a['longitude_deg']),3)]
  for a in rows if re.fullmatch('[A-Z]{4}',a['ident']) and a['ident'] not in keep and a['type']!='closed' and a['iso_country']!='EG' and not a['ident'].startswith('HE') and not MIL.search(a['name'])},
  open('icao.json','w'),separators=(',',':'),ensure_ascii=False)
