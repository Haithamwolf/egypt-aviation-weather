"""Drain the FAA SWIM NOTAM queue into notams.json. ponytail: the live stream carries only new/changed NOTAMs; add FNS Initial Load when access exists."""
import os, re, json, sys, time, subprocess, datetime as dt, xml.etree.ElementTree as ET

def stamp(v):  # -> YYYYMMDDHHMM, '' when open-ended
    d = re.sub(r'\D', '', v or '')
    return d[:12] if len(d) >= 12 else ''

def parse(xml):
    out = []
    for el in ET.fromstring(xml).iter():
        if el.tag.rsplit('}', 1)[-1] != 'NOTAM':
            continue
        f = {c.tag.rsplit('}', 1)[-1]: (c.text or '').strip() for c in el.iter()}
        out.append(f)
    return out

def apply(db, f, airports):
    icao = f.get('icaoLocation') or f.get('location') or ''
    if icao not in airports:
        fir = f.get('affectedFIR', '')
        if fir != 'HECC': return
        icao = 'HECC'
    s, n, y = f.get('series', ''), f.get('number', ''), f.get('year', '')
    if f.get('type') in ('R', 'C') and f.get('referredNumber'):
        db.pop(f"{icao} {f.get('referredSeries', s)}{f['referredNumber']}/{f.get('referredYear', y)}", None)
    if f.get('type') == 'C' or not f.get('text'):
        return
    db[f"{icao} {s}{n}/{y}"] = {'i': icao, 's': stamp(f.get('effectiveStart')), 'e': stamp(f.get('effectiveEnd')), 't': f['text']}

def save(doc):
    now = dt.datetime.now(dt.timezone.utc)
    doc['n'] = {k: v for k, v in doc['n'].items() if not v['e'] or v['e'] > now.strftime('%Y%m%d%H%M')}
    doc['updated'] = now.strftime('%Y-%m-%dT%H:%MZ')
    json.dump(doc, open('notams.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    for c in (['config', 'user.name', 'notam-bot'], ['config', 'user.email', 'notam-bot@users.noreply.github.com'],
              ['add', 'notams.json']):
        subprocess.run(['git', *c], check=True)
    if subprocess.run(['git', 'diff', '--cached', '--quiet']).returncode:  # commit only when something changed
        for c in (['commit', '-m', 'NOTAMs'], ['pull', '--rebase'], ['push']):
            subprocess.run(['git', *c], check=True)

def main():
    e = os.environ
    if not all(e.get(k) for k in ('SWIM_URL', 'SWIM_VPN', 'SWIM_QUEUE', 'SWIM_USER', 'SWIM_PASS')):
        print('SWIM secrets not set; nothing to do'); return
    from solace.messaging.messaging_service import MessagingService
    from solace.messaging.resources.queue import Queue
    from solace.messaging.config.transport_security_strategy import TLS
    ap = json.load(open('fldata.json'))['ap']
    airports = {k for k, v in ap.items() if v[2] != 'United States'}
    try: doc = json.load(open('notams.json'))
    except FileNotFoundError: doc = {'since': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d'), 'n': {}}
    svc = MessagingService.builder().from_properties({
        'solace.messaging.transport.host': e['SWIM_URL'], 'solace.messaging.service.vpn-name': e['SWIM_VPN'],
        'solace.messaging.authentication.scheme.basic.username': e['SWIM_USER'],
        'solace.messaging.authentication.scheme.basic.password': e['SWIM_PASS'],
    }).with_transport_security_strategy(TLS.create().with_certificate_validation(
        False, validate_server_name=True, trust_store_file_path='/etc/ssl/certs/')).build()
    svc.connect()
    rcv = svc.create_persistent_message_receiver_builder().build(Queue.durable_exclusive_queue(e['SWIM_QUEUE']))
    rcv.start()
    end = time.time() + 480
    while time.time() < end:
        batch, found, sample = [], 0, ''
        while len(batch) < 5000 and time.time() < end:
            m = rcv.receive_message(timeout=5000)
            if m is None: break
            batch.append(m)
            body = m.get_payload_as_string() or bytes(m.get_payload_as_bytes() or b'').decode('utf-8', 'replace')
            try:
                for f in parse(body): found += 1; apply(doc['n'], f, airports)
            except ET.ParseError:
                pass
            sample = sample or body
        if not batch: break
        if not found:  # unknown format: keep the messages on the queue
            print(sample[:1500]); sys.exit('no NOTAM element recognised; nothing acknowledged')
        save(doc)  # publish first, acknowledge after
        for m in batch: rcv.ack(m)
        print(len(batch), 'messages', found, 'NOTAMs', len(doc['n']), 'kept')
    rcv.terminate(); svc.disconnect()

if __name__ == '__main__':
    main()
