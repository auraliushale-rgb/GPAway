"""Run from repository root with pypdf after updating public curriculum PDFs."""
from pathlib import Path
import json
from pypdf import PdfReader

docs = {}
for path in sorted(Path("docs").glob("*.pdf")):
    docs[path.name] = [" ".join(page.extract_text().split()) for page in PdfReader(path).pages]
print(len(docs), "documents. No text:", [name for name, pages in docs.items() if not any(pages)])
Path("api/_lib/study-pages.json").write_text(json.dumps(docs,ensure_ascii=False),encoding="utf8")
