"""Fetches, for every bundled city, the weather model's hours and the nearest airport's reports.

    python3 -I scripts/study/fetch-weather.py OUT

Writes OUT/<city>.json (Open-Meteo archive, CC BY 4.0) and OUT/<airport>.csv (airport reports collected by the Iowa
Environmental Mesonet). Used by pack-cities.mjs and air-study.py. No key is needed and nothing personal is sent.
"""
from __future__ import annotations

import datetime as dt
import json
import pathlib
import sys
import time
import urllib.parse
import urllib.request

AIRPORTS = {
    "patna": "VEPT", "doha": "OTHH", "singapore": "WSSS", "chongqing": "ZUCK", "seoul": "RKSS", "tokyo": "RJTT",
    "seville": "LEZL", "fresno": "FAT", "yakima": "YKM", "portland": "PDX", "niamey": "DRRN", "cuiaba": "SBCY",
    "darwin": "YPDN",
}
HOURLY = "temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,shortwave_radiation"


def get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=150) as response:
        return response.read()


def main(out: pathlib.Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    cities = json.loads(pathlib.Path("data/cities/index.json").read_text())
    day = dt.timedelta(days=1)
    for city in cities:
        first = dt.date.fromisoformat(city["from"]) - day
        last = dt.date.fromisoformat(city["to"]) + day
        query = urllib.parse.urlencode({
            "latitude": city["place"]["lat"], "longitude": city["place"]["lon"], "start_date": first,
            "end_date": last, "hourly": HOURLY, "wind_speed_unit": "ms", "timezone": "GMT",
        })
        (out / f"{city['id']}.json").write_bytes(get(f"https://archive-api.open-meteo.com/v1/archive?{query}"))
        station = AIRPORTS[city["id"]]
        query = urllib.parse.urlencode([
            ("station", station), ("data", "tmpc"), ("data", "dwpc"), ("year1", first.year), ("month1", first.month),
            ("day1", first.day), ("year2", last.year), ("month2", last.month), ("day2", last.day), ("tz", "Etc/UTC"),
            ("format", "onlycomma"), ("missing", "empty"), ("report_type", 3), ("report_type", 4),
        ])
        (out / f"{station}.csv").write_bytes(get(f"https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?{query}"))
        print(city["id"], station, flush=True)
        time.sleep(5)


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
