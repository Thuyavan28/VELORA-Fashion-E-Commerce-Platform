import json
from pathlib import Path
from pypdf import PdfReader
import pypdfium2 as pdfium
folder = Path(__file__).resolve().parents[1] / "test-results"
expected = json.loads((folder/"invoice-expected.json").read_text())
def extract(when):
    filename = folder / ("invoice-"+when+".pdf")
    return " ".join(" ".join(p.extract_text() for p in PdfReader(filename).pages).split())
before, after = extract("before"), extract("after")
pdf = pdfium.PdfDocument(folder/"invoice-after.pdf")
pdf[0].render(scale=1).to_pil().save(folder/"invoice-preview.png")
details = [expected["product"], expected["invoice"], "Total: INR %.2f" % (expected["amount"]/100), "Qty 1"]
assert all(s in after for s in details), after
assert before == after and expected["unchanged"]
(folder/"invoice.json").write_text(json.dumps({"events":[{"ids":"OR-19 OR-26","status":"PASS","detail":details+["Both extracts match after repricing."]}]},indent=2))
print(details)
