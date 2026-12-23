"""Proves that every quote in data/clauses.json occurs in the file that was read, and that the file's hash is the recorded one.

    python3 -I scripts/study/check-quotes.py DIR [DIR ...]

Each DIR holds the downloaded law files (addresses are in data/clauses.json). The files are not in the repository:
most are large, and some may not be redistributed. White space and invisible direction marks are ignored in the
comparison, because a quote often runs over a line or a table cell in the original. Nothing else is.
"""
from __future__ import annotations

import hashlib
import html
import json
import pathlib
import re
import sys

INVISIBLE = r"[\s\u200b\u200e\u200f\u202a-\u202e\ufeff]+"


def plain(path: pathlib.Path) -> str:
    text = path.read_bytes().decode("utf8", "replace")
    if path.suffix == ".json":
        text = json.dumps(json.loads(text), ensure_ascii=False)
        text = text.replace("\\r", "").replace("\\n", "\n").replace("\\t", "").replace('\\"', '"')
    if path.suffix in (".html", ".xml", ".json"):
        text = re.sub(r"(?s)<(script|style).*?</\1>", "", text)
        text = html.unescape(re.sub(r"<[^>]+>", "", text))
    return re.sub(INVISIBLE, "", text)


def main() -> int:
    folders = [pathlib.Path(p) for p in sys.argv[1:]]
    if not folders:
        print(__doc__)
        return 2
    here = pathlib.Path(__file__).resolve().parents[2]
    clauses = json.loads((here / "data/clauses.json").read_text("utf8"))["clauses"]
    texts: dict[pathlib.Path, str] = {}

    def find(name: str) -> pathlib.Path | None:
        return next((f / name for f in folders if (f / name).is_file()), None)

    bad = 0
    for c in clauses:
        read, hashed = find(c["read"]), find(c["hashOf"])
        if not read or not hashed:
            print("FILE MISSING ", c["id"], c["read"], c["hashOf"])
            bad += 1
            continue
        if read not in texts:
            texts[read] = plain(read)
        if re.sub(INVISIBLE, "", c["quote"]) not in texts[read]:
            print("QUOTE MISSING", c["id"])
            bad += 1
        if hashlib.sha256(hashed.read_bytes()).hexdigest() != c["sha256"]:
            print("HASH DIFFERS ", c["id"], c["hashOf"])
            bad += 1
    print(f"{len(clauses)} quotes checked, {bad} problems")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
