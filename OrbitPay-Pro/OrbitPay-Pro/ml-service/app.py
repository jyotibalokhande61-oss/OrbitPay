from fastapi import FastAPI
from pydantic import BaseModel, Field
from forest import fit_forecast, predict, segment, intent, metrics
import time

app=FastAPI()
forecast=fit_forecast()
class Transaction(BaseModel):
    amount:float=Field(gt=0,le=100000)
    hour:int=Field(ge=0,le=23)
    transactionsLastHour:int=Field(ge=0)

@app.get('/health')
def health():
    return {'status':'ok'}

@app.post('/predict')
def score(t:Transaction):
    return predict(t.amount,t.hour,t.transactionsLastHour)

@app.post('/intent')
def classify(data:dict):
    return {'intent':intent(data['question'][:200])}

@app.post('/analytics')
def analytics(data:dict):
    records=data['records']
    if data['admin']:
        return dict(metrics=metrics,segments=segment(records))
    weeks=[0.0]*4
    now=int(time.time()*1000)
    for r in records:
        age=(now-r['posted'])//604800000
        if 0<=age<4:
            weeks[3-age]+=r['paise']/100
    enough=sum(w>0 for w in weeks)>=3
    return dict(weeks=weeks,estimate=round(max(0,float(forecast.predict([weeks])[0])),2) if enough else None)

if __name__=='__main__':
    import uvicorn
    uvicorn.run(app,host='0.0.0.0',port=5001)
