"""Temporal backtest at fixed elapsed-time landmarks, synthetic closed tickets only."""
from datetime import date, timedelta
from collections import defaultdict
from bisect import bisect_right
from statistics import mean
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from dataset import generate, LIMITS, START

def split(rows):
    cut = START + timedelta(days=60)
    for r in rows:
        if r['status'] != 'closed':
            continue
        opened = date.fromisoformat(r['opened'])
        # Exclude any train record that might close on or after the cutoff.
        latest = opened + timedelta(days=1, minutes=r['minutes'])
        if opened >= cut:
            yield 'test', r
        elif latest < cut:
            yield 'train', r

def benchmark():
    groups = defaultdict(list)
    test = []
    for part, r in split(generate()):
        if part == 'train':
            groups[r['priority']].append(r['minutes'])
        else:
            test.append(r)
    for times in groups.values():
        times.sort()
    print('Train', sum(map(len, groups.values())), 'Test', len(test))
    for fraction in (.25, .5, .75, .9):
        X, y, xt, yt, estimates = [], [], [], [], []
        for level, limit in LIMITS.items():
            age = int(limit * fraction)
            times = groups[level]
            n = len(times) - bisect_right(times, age)
            missed = len(times) - bisect_right(times, limit)
            assert n >= 30
            features = [int(k == level) for k in LIMITS]
            for value in times:
                if value > age:
                    X.append(features)
                    y.append(int(value > limit))
            for r in test:
                if r['priority'] == level and r['minutes'] > age:
                    xt.append(features)
                    yt.append(int(r['minutes'] > limit))
                    estimates.append(missed / n)
        lr = LogisticRegression().fit(X, y)
        print('Age', fraction, 'n', len(yt), 'misses', sum(yt))
        for name, scores in [('pooled', [mean(y)] * len(yt)), ('priority rate', estimates),
                             ('logistic', lr.predict_proba(xt)[:, 1])]:
            print(name, 'Brier %.5f AUC %.4f' % (brier_score_loss(yt, scores), roc_auc_score(yt, scores)))

if __name__ == '__main__':
    benchmark()
