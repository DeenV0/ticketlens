"""Train two classifiers on intake features only and export portable LR weights."""
import json
import re
import unicodedata
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.metrics import accuracy_score,precision_recall_fscore_support,confusion_matrix
from dataset import CONFIG,SUFFIXES,LIMITS,ROOT,generate


def normalize(s):
    s=unicodedata.normalize('NFD',s.lower().replace('đ','d'))
    return ' '.join(re.findall('[a-z0-9]+',''.join(c for c in s if not unicodedata.combining(c))))


def train():
    rows=list(generate())
    training=[r for i,r in enumerate(rows) if i%10<8]
    test=[r for i,r in enumerate(rows) if i%10>=8]
    assert not {r['description'] for r in training}&{r['description'] for r in test}
    result={'templates':CONFIG,'suffixes':SUFFIXES,'limits':LIMITS,'size':len(rows),'train':len(training)}
    for target in ('category','priority'):
        def features(r):
            if target=='category':
                return normalize(r['description'])
            return f"impact{r['impact']} urgency{r['urgency']}"
        vec=TfidfVectorizer()
        x=vec.fit_transform(map(features,training))
        xt=vec.transform(map(features,test))
        y=[r[target] for r in training]
        yt=[r[target] for r in test]
        scores={}
        for name,clf in [('Logistic Regression',LogisticRegression(max_iter=500)),
                         ('Naive Bayes',MultinomialNB()),
                         ('Random Forest',RandomForestClassifier(n_estimators=60,random_state=2026))]:
            clf.fit(x,y)
            predicted=clf.predict(xt)
            precision,recall,f1,_=precision_recall_fscore_support(yt,predicted,average='macro',zero_division=0)
            scores[name]=dict(accuracy=accuracy_score(yt,predicted),precision=precision,recall=recall,f1=f1,
                              matrix=confusion_matrix(yt,predicted,labels=clf.classes_).tolist())
            if isinstance(clf,LogisticRegression):
                result[target]=dict(labels=clf.classes_.tolist(),words=vec.get_feature_names_out().tolist(),
                                    idf=vec.idf_.round(9).tolist(),weights=clf.coef_.round(9).tolist(),
                                    bias=clf.intercept_.round(9).tolist())
            print(target,name,round(f1,4))
        result[target]['scores']=scores
    return result


if __name__=='__main__':
    payload=json.dumps(train(),ensure_ascii=False,separators=(',',':'))
    (ROOT/'ticketlens'/'model.js').write_text('const model = '+payload+';\nif(typeof module!=="undefined")module.exports=model;\n',encoding='utf8')
