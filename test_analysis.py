import unittest
from io import StringIO
from analyze import analyze


def report(records):
    return analyze(StringIO("id,category,status,minutes\n" + records))


class Tickets(unittest.TestCase):
    def test_median(self):
        self.assertEqual(report("1,A,closed,0\n2,B,closed,5")["median_minutes"], 2.5)

    def test_open(self):
        self.assertIsNone(report("1,B,open,")["median_minutes"])

    def test_groups(self):
        self.assertEqual(report("1,A,open,\n2,A,closed,2")["by_category"], {"A":2})

    def test_invalid(self):
        for data in ("1,A,open,\n1,B,open,", "1,A,closed,-1", "1,A,open,8", "1,A,closed,"):
            with self.assertRaises(ValueError):
                report(data)
