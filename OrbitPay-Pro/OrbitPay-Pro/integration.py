"""Run from the project root using py integration.py after startup.
Creates a new demo account and two posted payments. Never calls Razorpay."""
import http.cookiejar
import json
import re
import time
import urllib.request
import urllib.error
import uuid
from pathlib import Path


def session():
    c = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(path, data=None, expected=200):
        req = urllib.request.Request('http://localhost:8081/api/' + path,
            data=None if data is None else json.dumps(data).encode(),
            headers={'Content-Type':'application/json','X-Orbit-Request':'1'})
        try:
            with c.open(req, timeout=30) as res:
                assert res.status == expected
                raw = res.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as err:
            if err.code != expected:
                raise
    return call


def code(handle):
    for _ in range(20):
        with urllib.request.urlopen('http://localhost:8025/api/v1/messages',timeout=5) as res:
            messages = json.load(res)['messages']
        for msg in messages:
            if msg['Subject'].endswith(' '+handle):
                return re.search(r'\b\d{6}\b',msg['Snippet'])[0]
        time.sleep(.5)
    raise RuntimeError('OTP missing in Mailpit')


person,admin=session(),session()
uid='test'+uuid.uuid4().hex[:10]
person('register',{'handle':uid,'name':'QA Wallet','password':uuid.uuid4().hex})
person('otp',{'code':code(uid)})
person('manage',dict(id=uid,action='freeze'),403)
pw=next(line.split('=',1)[1].strip() for line in Path('.env').read_text().splitlines() if line.startswith('ADMIN_PASSWORD='))
admin('login',dict(handle='admin',password=pw))
time.sleep(1)
admin('otp',dict(code=code('admin')))
assert admin('state')['admin']
assert admin('analytics')['metrics']['samples']==1000
def transfer(n):
    return {'ref':str(uuid.uuid4()),'from':uid,'recipient':'anaya','paise':n,'memo':'Integration test'}
def balance():
    return person('state')['me']['paise']
small=transfer(50000)
assert person('pay',small)['decision']=='sent'
person('pay',small)
assert balance()==9950000
a=person('pay',transfer(7500000))
assert a['decision']=='pending' and balance()==9950000
admin('manage',dict(action='freeze',id=uid))
person('pay',transfer(100),423)
approve=dict(action='approve',id=a['ref'])
admin('manage',approve,423)
admin('manage',dict(action='unfreeze',id=uid))
admin('manage',approve)
admin('manage',approve,409)
assert balance()==2450000
print('Passed account creation, OTP, access controls, analytics, replay, hold, freeze and approval.')
