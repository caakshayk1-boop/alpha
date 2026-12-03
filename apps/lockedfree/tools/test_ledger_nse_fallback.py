import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from ledger_nse_fallback import parse_archive, parse_csv, patch_missing

P, D = "2026-12-01", "2026-12-02"
HEADER = "TradDt,BizDt,Sgmt,Src,FinInstrmTp,TckrSymb,SctySrs,OpnPric,HghPric,LwPric,ClsPric,PrvsClsgPric,TtlTradgVol\n"
ROW = f"{D},{D},CM,NSE,STK,ACME,EQ,101,105,99,104,100,20\n"

class NseFallbackTest(unittest.TestCase):
    def test_exact_final_archive_and_valid_bar(self):
        member = "BhavCopy_NSE_CM_0_0_0_20261202_F_0000.csv"
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr(member, HEADER + ROW)
        self.assertEqual(parse_archive(buf.getvalue(), D, member)["ACME"], (100, {"o":101,"h":105,"l":99,"c":104}))
        with self.assertRaises(ValueError):
            parse_archive(buf.getvalue(), D, "incorrect.csv")

    def test_wrong_date_duplicates_no_volume_and_bad_ohlc_fail_closed(self):
        for row in (ROW.replace(D,P), ROW * 2, ROW.replace(",20\n",",0\n"), ROW.replace(",105,",",100,")):
            with self.assertRaises(ValueError):
                parse_csv(io.StringIO(HEADER+row),D)

    def test_other_series_ignored(self):
        rows = parse_csv(io.StringIO(HEADER+ROW+ROW.replace(",EQ,",",BE,")),D)
        self.assertEqual(list(rows),["ACME"])

    def test_inserts_exact_missing_bar_only_on_two_matching_prior_closes(self):
        cash = parse_csv(io.StringIO(HEADER+ROW),D)
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            p = root/"ACME.json"
            hist = {"ACME": {P:{"c":100.0}}}
            for prev in [{"date":P,"c":200},{"date":"2026-11-30","c":100}]:
                p.write_text(json.dumps([prev]))
                self.assertEqual(patch_missing(hist,["ACME"],D,P,root,cash),[])
            p.write_text(json.dumps([{"date":P,"c":100}]))
            hist["ACME"][P]["c"] = 99.5
            self.assertEqual(patch_missing(hist,["ACME"],D,P,root,cash),[])
            hist["ACME"][P]["c"] = 100
            self.assertEqual(patch_missing(hist,["ACME"],D,P,root,cash),["ACME"])
            self.assertEqual(hist["ACME"][D]["c"],104)
            hist["ACME"][D]["c"] = 103
            self.assertEqual(patch_missing(hist,["ACME"],D,P,root,cash),[])
            self.assertEqual(hist["ACME"][D]["c"],103)

if __name__ == "__main__":
    unittest.main()
