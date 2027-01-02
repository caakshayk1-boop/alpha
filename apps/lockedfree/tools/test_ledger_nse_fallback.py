import datetime as dt
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from ledger_nse_fallback import keep_recorded, parse_archive, parse_csv, patch_missing, recover_completed

P, D = "2026-12-01", "2026-12-02"
HEADER = "TradDt,BizDt,Sgmt,Src,FinInstrmTp,TckrSymb,SctySrs,OpnPric,HghPric,LwPric,ClsPric,PrvsClsgPric,TtlTradgVol\n"
ROW = f"{D},{D},CM,NSE,STK,ACME,EQ,101,105,99,104,100,20\n"

class NseFallbackTest(unittest.TestCase):
    def test_a_recorded_index_close_survives_the_vendor_dropping_it(self):
        bench = {P: 100.0}
        days = [{"date": P, "benchmark_close": 999}, {"date": D, "benchmark_close": 101.5}, {"date": D, "benchmark_close": 101.5}, {"date": "2026-12-03", "benchmark_close": None}]
        self.assertEqual(keep_recorded(bench, days), [D])
        self.assertEqual(bench, {P: 100.0, D: 101.5})
        self.assertEqual(keep_recorded(bench, None), [])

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

    def test_forming_benchmark_never_suppresses_preceding_completed_archive(self):
        d3 = "2026-12-03"
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "ACME.json").write_text(json.dumps([{"date": P, "c": 100}]))
            bars = {"ACME": {P: {"o":100,"h":100,"l":100,"c":100}}}
            called = []
            def archive(day):
                called.append(day)
                self.assertEqual(day, D)
                return parse_csv(io.StringIO(HEADER+ROW),D)
            records = recover_completed(bars, ["ACME"], {P: 1000, D: 1001, d3: 1002}, P, root,
                                        dt.datetime.fromisoformat("2026-12-03T12:00:00+05:30"), archive)
            self.assertEqual(called,[D])
            self.assertEqual(records,[{"session": D, "source": "NSE CM-UDiFF Final", "symbols": ["ACME"]}])
            self.assertNotIn(d3,bars["ACME"])

    def test_two_completed_missing_dates_require_a_contiguous_anchored_price_chain(self):
        d3 = "2026-12-03"
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "ACME.json").write_text(json.dumps([{"date": P, "c": 100}]))
            start = dt.datetime.fromisoformat("2026-12-03T16:30:00+05:30")
            for prior_3, eligible in [(104, True), (103.99, False)]:
                bars = {"ACME": {P: {"o":100,"h":100,"l":100,"c":100}}}
                def archive(day):
                    row = ROW if day == D else f"{d3},{d3},CM,NSE,STK,ACME,EQ,104,110,102,107,{prior_3},20\n"
                    return parse_csv(io.StringIO(HEADER+row),day)
                records = recover_completed(bars,["ACME"],{P:1000,D:1001,d3:1002},P,root,start,archive)
                self.assertEqual([r["session"] for r in records], [D,d3] if eligible else [D])
                self.assertEqual(d3 in bars["ACME"],eligible)

    def test_missing_first_archive_cannot_start_a_later_chain(self):
        d3 = "2026-12-03"
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "ACME.json").write_text(json.dumps([{"date": P, "c": 100}]))
            calls = []
            def unavailable(day):
                calls.append(day)
                raise OSError("missing exact file")
            bars = {"ACME": {P: {"o":100,"h":100,"l":100,"c":100}}}
            self.assertEqual(recover_completed(bars,["ACME"],{P:1000,D:1001,d3:1002},P,root,
                                                dt.datetime.fromisoformat("2026-12-03T16:31:00+05:30"),unavailable), [])
            self.assertEqual(calls,[D])

if __name__ == "__main__":
    unittest.main()
