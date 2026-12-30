from forest import predict, segment, metrics, intent
for hour in range(24):
    for n,flag in [(500,False),(75000,True)]:
        t=predict(n,hour,0)
        assert t['suspicious']==flag, t
        assert abs(t['base']+sum(t['impact'])-t['riskScore'])<.04
assert len(segment([{'sender':str(i),'paise':i*1000} for i in range(4)]))==4
assert intent('what is my balance')=='balance'
assert intent('how much did I spend')=='spent'
print(metrics)
