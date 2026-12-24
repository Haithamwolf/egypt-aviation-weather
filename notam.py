# NOTAMs from the public FAA NOTAM Search, civil airports only, saved for the flight folder
import datetime, json, time, urllib.parse, urllib.request
IDS = ('HECA HESX HECP HEBA HEAL HEMM HEGN HESH HEMA HELX HESN HEBL HEAT HESG HEPS HEAR HETR HETB HESC HESW HEDK HEKG HEOW '
       'OMDB OMDW OMAA OMSJ OERK OEJN OEDF OEMA OTHH OKKK OBBI OOMS OJAI OLBA ORBI HSSK HLLM HAAB DTTA GMMN '
       'LTFM LTAI LGAV LCLK LMML LIRF LIML LEMD LEBL LFPB LFPG LFMN LSGG EGLL EGGW EGLF EDDF EDDM EHAM LOWW').split()

def fetch(icao):
    out, offset = [], 0
    while True:
        body = urllib.parse.urlencode({'searchType': 0, 'designatorsForLocation': icao, 'offset': offset,
                                       'notamsOnly': 'false', 'radius': 10}).encode()
        req = urllib.request.Request('https://notams.aim.faa.gov/notamSearch/search', body,
                                     {'User-Agent': 'egypt-aviation-weather (hourly, civil airports)'})
        d = json.load(urllib.request.urlopen(req, timeout=30))
        rows = d['notamList']
        out += [t.strip() for n in rows for t in [n.get('icaoMessage') or n.get('traditionalMessage') or ''] if t.strip()]
        offset += len(rows)
        time.sleep(1)
        if not rows or offset >= d.get('totalNotamCount', 0) or offset >= 150:
            return out

if __name__ == '__main__':
    ap, bad = {}, 0
    for i in IDS:
        try:
            ap[i] = fetch(i)
        except Exception as e:
            print(i, e)
            bad += 1
            if bad >= 5 and not ap:
                raise SystemExit('FAA NOTAM Search refused the requests; keeping the old file')
    if not ap or not any(ap.values()):
        raise SystemExit('no NOTAMs received; keeping the old file')
    now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
    json.dump({'updated': now, 'ap': ap}, open('notam.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(ap), 'airports', sum(map(len, ap.values())), 'NOTAMs')
