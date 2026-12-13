import csv
import io
import json
import subprocess
import unittest
from dataset import generate,ROOT
from analyze import analyze


class Dataset(unittest.TestCase):
    def test_parity(self):
        real=json.loads(subprocess.check_output(['node','-e',
            "process.stdout.write(JSON.stringify(require('./ticketlens/engine').simulate()))"]))
        self.assertEqual(real,list(generate()))

    def test_split(self):
        rows=list(generate())
        a={r['description'] for i,r in enumerate(rows) if i%10<8}
        b={r['description'] for i,r in enumerate(rows) if i%10>=8}
        self.assertFalse(a&b)

    def test_snapshot(self):
        stream=io.StringIO()
        writer=csv.DictWriter(stream,fieldnames=next(generate()))
        writer.writeheader()
        writer.writerows(generate())
        stream.seek(0)
        result=analyze(stream)
        self.assertEqual((result['total'],result['open'],result['median_minutes']),(5000,278,115))

    def test_models(self):
        data=json.loads((ROOT/'ticketlens/model.js').read_text(encoding='utf8').splitlines()[0][14:-1])
        for k in ['category','priority']:
            for scores in data[k]['scores'].values():
                m=scores['matrix']
                self.assertEqual(sum(map(sum,m)),1000)
                self.assertAlmostEqual(sum(row[i] for i,row in enumerate(m))/1000,scores['accuracy'])
