"""Fetches measured WBGT and the weather model's values for the same places.

    python3 -I scripts/study/fetch-measured.py OUT JAPAN_STATIONS.csv

Singapore: the National Environment Agency's station readings through data.gov.sg (Singapore Open Data Licence 1.0),
every fourth day from April to July 2026. Japan: the Ministry of the Environment's observed WBGT, July and August
2025, at the eleven stations that have a measured globe. The ministry's terms do not let the readings be passed on,
so only statistics made from them are published. JAPAN_STATIONS.csv is the station list from the same site
(wbgt_point_master). No key is needed. It makes a few hundred requests, slowly.
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import pathlib
import sys
import time
import urllib.parse
import urllib.request

JAPAN = ["44132", "62078", "51106", "82182", "91197", "14163", "88317", "67437", "54232", "34392", "74182"]
MODEL = "temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,shortwave_radiation"


def get(url: str) -> dict:
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=120) as response:
                return json.loads(response.read().decode("utf-8", "replace"))
        except (OSError, ValueError) as why:
            print("again:", why, file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    raise SystemExit(f"gave up: {url}")


def singapore() -> dict:
    stations: dict[str, list] = {}
    rows: list[list] = []
    for step in range(0, 120, 4):
        day = dt.date(2026, 4, 1) + dt.timedelta(step)
        token = None
        while True:
            url = f"https://api-open.data.gov.sg/v2/real-time/api/weather?api=wbgt&date={day}"
            if token:
                url += "&paginationToken=" + urllib.parse.quote(token)
            data = get(url).get("data") or {}
            for record in data.get("records", []):
                stamp = record["datetime"]
                if stamp[14:16] != "00":
                    continue
                for reading in record["item"]["readings"]:
                    s = reading["station"]
                    place = reading["location"]
                    stations[s["id"]] = [s["name"], float(place["latitude"]), float(place["longitude"])]
                    try:
                        rows.append([s["id"], stamp[:16], float(reading["wbgt"])])
                    except ValueError:
                        pass
            token = data.get("paginationToken")
            if not token:
                break
            time.sleep(0.6)
        print(day, len(rows), flush=True)
    return {"stations": stations, "rows": rows}


def japan(master: pathlib.Path) -> dict:
    stations = {}
    with open(master, newline="", encoding="utf-8-sig") as f:
        for row in list(csv.reader(f))[1:]:
            row = [x.strip() for x in row]
            if row[2] in JAPAN and row[14]:
                stations[row[2]] = [row[5], float(row[7]) + float(row[8]) / 60, float(row[9]) + float(row[10]) / 60]
    raw = []
    for station in stations:
        for first, last in (("20250701000000", "20250731230000"), ("20250801000000", "20250831230000")):
            url = ("https://www.wbgt.env.go.jp/api/v1/getSurveyData?data_type=1&location_type=1"
                   f"&wbgt_nos={station}&date_from={first}&date_to={last}")
            raw.append([station, first, get(url)])
            time.sleep(1.5)
    return {"stations": stations, "raw": raw}


def model(stations: dict, first: str, last: str) -> dict:
    out = {}
    points = list(stations.items())
    for i in range(0, len(points), 10):
        group = points[i:i + 10]
        query = urllib.parse.urlencode({
            "latitude": ",".join(str(p[1]) for _, p in group), "longitude": ",".join(str(p[2]) for _, p in group),
            "start_date": first, "end_date": last, "hourly": MODEL, "wind_speed_unit": "ms", "timezone": "GMT",
        })
        answer = get(f"https://archive-api.open-meteo.com/v1/archive?{query}")
        for (station, _), series in zip(group, answer if isinstance(answer, list) else [answer]):
            out[station] = series
        time.sleep(3)
    return out


def save(path: pathlib.Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False))


def main(out: pathlib.Path, master: pathlib.Path) -> None:
    sg = singapore()
    save(out / "sg" / "sg_wbgt.json", sg)
    save(out / "sg" / "meteo.json", model(sg["stations"], "2026-03-31", "2026-07-30"))
    jp = japan(master)
    save(out / "jp" / "jp_raw.json", jp)
    save(out / "jp" / "meteo.json", model(jp["stations"], "2025-06-30", "2025-09-01"))


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
