"""How far the weather model's air temperature, heat index and Korean apparent temperature are from airport reports,
and how often an answer given from the model agrees with the airport.

    python3 -I scripts/study/air-study.py WEATHER

WEATHER holds the files made by fetch-weather.py. error = model - airport. Patna's airport is left out of the two
measures that use humidity: its dew points looked wrong in May 2024 (docs/VALIDATION.md).
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import math
import pathlib
import sys

AIRPORTS = {
    "patna": "VEPT", "doha": "OTHH", "singapore": "WSSS", "chongqing": "ZUCK", "seoul": "RKSS", "tokyo": "RJTT",
    "seville": "LEZL", "fresno": "FAT", "yakima": "YKM", "portland": "PDX", "niamey": "DRRN", "cuiaba": "SBCY",
    "darwin": "YPDN",
}


def humidity(t: float, dew: float) -> float:
    es = lambda x: math.exp(17.625 * x / (243.04 + x))
    return 100 * es(dew) / es(t)


def heat_index(t: float, r: float) -> float:
    simple = (0.5 * (t + 61 + (t - 68) * 1.2 + r * 0.094) + t) / 2
    if simple < 80:
        return simple
    h = (-42.379 + 2.04901523 * t + 10.14333127 * r - 0.22475541 * t * r - 0.00683783 * t * t - 0.05481717 * r * r
         + 0.00122874 * t * t * r + 0.00085282 * t * r * r - 0.00000199 * t * t * r * r)
    if r < 13 and 80 <= t <= 112:
        h -= (13 - r) / 4 * math.sqrt((17 - abs(t - 95)) / 17)
    if r > 85 and 80 <= t <= 87:
        h += (r - 85) / 10 * (87 - t) / 5
    return h


def korean(t: float, r: float) -> float:
    w = (t * math.atan(0.151977 * (r + 8.313659) ** 0.5) + math.atan(t + r) - math.atan(r - 1.676331)
         + 0.00391838 * r ** 1.5 * math.atan(0.023101 * r) - 4.686035)
    return -0.2442 + 0.55399 * w + 0.45535 * t - 0.0022 * w * w + 0.00278 * w * t + 3.0


def pairs(folder: pathlib.Path, city: str, station: str) -> list[dict[str, tuple[float, float]]]:
    """Model and airport values for every hour with a report within ten minutes of it."""
    model = json.loads((folder / f"{city}.json").read_text())
    hours = (model.get(city) or model)["hourly"]
    seen: dict[dt.datetime, tuple[float, float, float]] = {}
    with open(folder / f"{station}.csv", newline="") as f:
        for row in csv.DictReader(f):
            if not row["tmpc"] or not row["dwpc"]:
                continue
            at = dt.datetime.strptime(row["valid"], "%Y-%m-%d %H:%M")
            hour = (at + dt.timedelta(minutes=30)).replace(minute=0)
            gap = abs((at - hour).total_seconds())
            if gap <= 600 and (hour not in seen or gap < seen[hour][0]):
                seen[hour] = (gap, float(row["tmpc"]), float(row["dwpc"]))
    out = []
    for stamp, t, r in zip(hours["time"], hours["temperature_2m"], hours["relative_humidity_2m"]):
        report = seen.get(dt.datetime.fromisoformat(stamp))
        if report is None or t is None:
            continue
        _, seen_t, dew = report
        seen_r = humidity(seen_t, min(dew, seen_t))
        out.append({
            "air": (t, seen_t),
            "hi": (heat_index(t * 1.8 + 32, r), heat_index(seen_t * 1.8 + 32, seen_r)),
            "kma": (korean(t, r), korean(seen_t, seen_r)),
        })
    return out


def quantile(xs: list[float], p: float) -> float:
    return sorted(xs)[min(len(xs) - 1, int(p * len(xs)))]


def main(folder: pathlib.Path) -> None:
    held = {city: pairs(folder, city, station) for city, station in AIRPORTS.items()}
    bands = {"air": (-2.6, 2.9), "hi": (-8.0, 6.3), "kma": (-2.0, 1.6)}
    print("Error bands (model minus airport), hours where the model is at or above the floor")
    for key, floor, cities in (
        ("air", 28, list(held)),
        ("hi", 80, [c for c in held if c != "patna"]),
        ("kma", 28, [c for c in held if c != "patna"]),
    ):
        errors = [m - o for c in cities for m, o in (p[key] for p in held[c]) if m >= floor]
        print(f"  {key:4s} {len(cities):2d} airports {len(errors):6d} hours   "
              f"p05 {quantile(errors, 0.05):6.2f}   p95 {quantile(errors, 0.95):5.2f}")
    print("\nStates given from the model, scored against the airport")
    limits = {
        "air": [(80 - 32) / 1.8, 31, (90 - 32) / 1.8, 35, 37, (100 - 32) / 1.8, 40],
        "hi": [80, 90, 95, 100, 105],
        "kma": [31, 33],
    }
    for key, values in limits.items():
        p05, p95 = bands[key]
        cities = list(held) if key == "air" else [c for c in held if c != "patna"]
        for limit in values:
            applied = wrong = quiet = missed = may = over = 0
            for c in cities:
                for m, o in (p[key] for p in held[c]):
                    met = o >= limit - 1e-9
                    if m - p95 >= limit:
                        applied += 1
                        wrong += not met
                    elif m - p05 >= limit:
                        may += 1
                        over += met
                    else:
                        quiet += 1
                        missed += met
            print(f"  {key:4s} >= {limit:6.2f}  applied {applied:6d} wrong {100 * wrong / max(applied, 1):4.1f}%   "
                  f"not {quiet:6d} wrong {100 * missed / max(quiet, 1):4.1f}%   may {may:6d} met {100 * over / max(may, 1):3.0f}%")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
