from sklearn.ensemble import RandomForestClassifier
import numpy as np


# Synthetic demonstration data only. Features: amount, hour, transactions in last hour.
rng = np.random.default_rng(42)
n = 5000
amounts = np.r_[rng.lognormal(7.2,1.0,3000), rng.uniform(1000,100000,2000)]
hours = rng.integers(0, 24, size=n)
frequency = rng.poisson(lam=2.5, size=n)
# Synthetic label rule with noise: not representative of real bank fraud.
risk = (amounts > 50000) | ((hours < 5) & (amounts > 15000)) | (frequency >= 5)
labels = (risk | (rng.random(n) < 0.025)).astype(int)
X = np.column_stack([amounts, hours, frequency])
model = RandomForestClassifier(n_estimators=64, max_depth=8, min_samples_leaf=5, random_state=42, class_weight="balanced")
from sklearn.metrics import precision_score, recall_score, confusion_matrix
from sklearn.ensemble import IsolationForest
from sklearn.cluster import KMeans
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from math import factorial

train,test,y,truth=train_test_split(X,labels,test_size=.2,stratify=labels,random_state=86)
model.fit(train,y)
predicted=model.predict(test)
metrics=dict(precision=round(100*precision_score(truth,predicted),1),
             recall=round(100*recall_score(truth,predicted),1),
             matrix=confusion_matrix(truth,predicted).tolist(),samples=len(test))
outliers=IsolationForest(n_estimators=70,contamination=.04,random_state=42).fit(train)
background=train[:64].copy()

def explain(x):
    # Exact interventional Shapley values over all 8 feature subsets,
    # using a fixed 64-row empirical background.
    blocks=[]
    for mask in range(8):
        rows=background.copy()
        for j in range(3):
            if mask & (1<<j):
                rows[:,j]=x[j]
        blocks.append(rows)
    values=model.predict_proba(np.vstack(blocks))[:,1].reshape(8,-1).mean(axis=1)
    phi=[]
    for j in range(3):
        contributions=[]
        for m in range(8):
            if not m & (1<<j):
                k=m.bit_count()
                contributions.append((values[m|(1<<j)]-values[m])*factorial(k)*factorial(2-k)/6)
        phi.append(round(float(sum(contributions))*100,2))
    return round(float(values[0])*100,2),phi

def predict(amount,hour,frequency):
    x=[amount,hour,frequency]
    score=float(model.predict_proba([x])[0,1])
    base,phi=explain(x)
    return dict(suspicious=score>=.5,riskScore=round(score*100,2),base=base,impact=phi,
                unusual=bool(outliers.predict([x])[0]<0),hour=hour,attempts=frequency)

# Fit a synthetic weekly expense regressor. Do not use the output as financial advice.
def fit_forecast():
    from xgboost import XGBRegressor
    series=rng.lognormal(8,.95,(1600,1))*rng.uniform(.6,1.4,(1600,5))
    return XGBRegressor(n_estimators=60,max_depth=3,n_jobs=1,random_state=12).fit(series[:,:4],series[:,4])

def segment(records):
    data={}
    for r in records:
        a=data.setdefault(r['sender'],[0,0])
        a[0]+=1
        a[1]+=r['paise']/100
    if not data:
        return {}
    values=np.log1p(list(data.values()))
    groups=min(3,len(np.unique(values,axis=0)))
    km=KMeans(n_clusters=groups,random_state=32,n_init=10).fit(values)
    order=km.cluster_centers_[:,1].argsort().tolist()
    names={1:['Active'],2:['Lower spend','Higher spend'],3:['Lower spend','Mid spend','Higher spend']}
    return {key:names[groups][order.index(int(j))] for key,j in zip(data,km.labels_)}

questions={
 'balance':['balance','how much money do i have','available funds','my wallet balance'],
 'spent':['total spending','how much did i spend','money sent','expenses','spent this month'],
 'received':['received payments','money received','income','incoming transfers'],
 'pending':['fraud','pending payments','under review','suspicious transfer','held payment'],
 'largest':['largest payment','biggest transfer','highest expense'],
 'last':['latest transfer','last transaction','recent payment']}
corpus=[(k,q) for k,qs in questions.items() for q in qs]
vector=TfidfVectorizer(analyzer='char_wb',ngram_range=(3,5))
encoded=vector.fit_transform([q for k,q in corpus])
def intent(text):
    similarity=(encoded@vector.transform([text]).T).toarray().ravel()
    return corpus[int(similarity.argmax())][0] if similarity.max()>.23 else 'help'
