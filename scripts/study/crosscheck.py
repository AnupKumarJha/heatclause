"""A second working-out of every rule, written from the words of the texts, against the library's answers.

    node scripts/study/crosscheck.mjs | python3 -I scripts/study/crosscheck.py

Prints how many answers were compared and every kind of disagreement. Exit code 1 if there is any.
"""
from __future__ import annotations

import json
import math
import sys

RANK = {"not": 0, "unknown": 1, "may": 2, "applied": 3}
# Strongest first. Rest is further sorted by minutes an hour.
ORDER = ["stop", "limit-exceeded", "rest", "limit-hours", "adapt", "rotate", "one-of", "procedure", "shade", "water"]
EPS = 1e-9


def over(x: float, limit: float) -> bool:
    return x > limit + EPS


def at_least(x: float, limit: float) -> bool:
    return x >= limit - EPS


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


def law(duties: list[tuple], status: str = "evaluated") -> list:
    """duties: (state, kind, minutes, every). The law's answer is its surest duty, and the strongest at that level."""
    state = max((d[0] for d in duties), key=RANK.get, default="not")
    if RANK[state] < RANK["may"]:
        return [status, state, None, None, None]
    top = [d for d in duties if d[0] == state]
    best = min(top, key=lambda d: (ORDER.index(d[1]), -(d[2] / d[3] if d[2] else 0)))
    return [status, state, best[1], best[2], best[3]]


def yes(flag: bool, kind: str, minutes: int | None = None, every: int | None = None) -> tuple:
    return ("applied" if flag else "not", kind, minutes, every)


def expect(case: dict) -> dict[str, list]:
    date, hour, s, m = case["date"], case["hour"], case["setting"], case["reading"]
    outdoors = s["where"] == "outdoor-sun"
    air, wbgt = m["airC"], m["wbgtC"]
    f = air * 9 / 5 + 32
    heavy = s["work"] in ("heavy", "very-heavy")
    out: dict[str, list] = {}

    out["in"] = ["noNumber"]

    if date < "2021-05-27":
        out["qa"] = ["notRead"]
    else:
        ban = outdoors and "06-01" <= date[5:] <= "09-15" and 10 <= hour <= 15
        out["qa"] = law([yes(over(wbgt, 32.1), "stop"), yes(ban, "stop")])

    if not outdoors:
        out["cn"] = ["outOfScope"]
    else:
        high = s.get("forecastHighC")
        tiers = [("stop", 40, math.inf), ("limit-hours", 37, 40), ("rotate", 35, 37)]
        duties = []
        for kind, lo, hi in tiers:
            if high is not None:
                duties.append(yes(at_least(high, lo) and not at_least(high, hi), kind))
            elif at_least(air, hi):
                # The day's maximum is at least the one reading we have, so this tier's ceiling is passed.
                duties.append(("not", kind, None, None))
            elif hi == math.inf and at_least(air, lo):
                # A tier with a ceiling stays open until the day's maximum is known to be under it.
                duties.append(("may", kind, None, None))
            else:
                duties.append(("unknown", kind, None, None))
        out["cn"] = law(duties)

    if date < "2023-10-24":
        out["sg"] = ["notRead"]
    elif not outdoors:
        out["sg"] = ["outOfScope"]
    else:
        drink = True if date < "2024-09-06" else at_least(wbgt, 31)
        out["sg"] = law([yes(heavy and at_least(wbgt, 32), "rest", 10, 60), yes(drink, "water", None, 60)])

    if date < "2025-07-17":
        out["kr"] = ["notRead"]
    else:
        at = korean(air, m["rh"])
        long = s["longWork"]
        out["kr"] = law([yes(long and at_least(at, 33), "rest", 20, 120), yes(long and at_least(at, 31), "one-of")])

    if date < "2025-06-01":
        out["jp"] = ["notRead"]
    else:
        hot = s["longWork"] and (at_least(wbgt, 28) or at_least(air, 31))
        out["jp"] = law([yes(hot, "procedure")])

    if date < "2023-05-13":
        out["es"] = ["notRead"]
    elif not outdoors:
        out["es"] = ["outOfScope"]
    else:
        warning = s.get("officialWarning")
        if warning is None:
            out["es"] = ["needsInput", "unknown", None, None, None]
        else:
            # Two conditions: the warning, and other measures not being enough. Nobody has told us about the second.
            out["es"] = law([("may" if warning in ("orange", "red") else "not", "adapt", None, None)])

    if not outdoors:
        out["us-ca"] = ["outOfScope"]
    else:
        hot95 = at_least(f, 95)
        listed = ("applied" if s["sector"] != "other" else "unknown") if hot95 else "not"
        out["us-ca"] = law([
            yes(over(f, 80), "shade"),
            (listed, "procedure", None, None),
            yes(hot95 and s["sector"] == "agriculture", "rest", 10, 120),
        ])

    if date < "2023-07-17":
        out["us-wa"] = ["notRead"]
    elif not outdoors or s["sector"] == "agriculture":
        out["us-wa"] = ["outOfScope"]
    else:
        out["us-wa"] = law([
            yes(at_least(f, 80), "procedure"),
            yes(at_least(f, 90), "rest", 10, 120),
            yes(at_least(f, 100), "rest", 15, 60),
        ])

    if date < "2022-06-15":
        out["us-or"] = ["notRead"]
    elif s["sector"] == "agriculture":
        out["us-or"] = ["outOfScope"]
    else:
        hi = heat_index(f, m["rh"])
        exempt = s["work"] == "light" and not at_least(hi, 90)
        # Table 1 is the least of the plans, so it is all the law certainly asks.
        out["us-or"] = law([
            yes(outdoors and at_least(hi, 80) and not exempt, "shade"),
            yes(at_least(hi, 80) and not exempt, "water"),
            yes(at_least(hi, 90), "rest", 10, 120),
            yes(at_least(hi, 100), "rest", 15, 60),
        ])

    if not outdoors:
        dry = max(air, m.get("globeC", air))
        allow = max(0.0, s["outsideShadeWetBulbC"] - 27)
        wet = m["wetBulbC"]
        row = None
        if at_least(dry, 30) and not over(dry, 47):
            row = 29 if not over(dry, 34) else 28.5 if not over(dry, 39) else 28 if not over(dry, 44) else 27.5
        flat = yes(over(wet, 30), "limit-exceeded")
        table = yes(row is not None and over(wet, row + allow), "limit-exceeded")
        if over(dry, 47):
            # The Schedule stops at 47: it cannot say, and only the flat limit can still be crossed.
            table = ("unknown", "limit-exceeded", None, None)
        # Without a globe reading a hotter globe could still lower the limit.
        if table[0] == "not" and "globeC" not in m and over(wet, 27.5 + allow):
            table = ("unknown", "limit-exceeded", None, None)
        out["in-ga"] = law([flat, table])

    watts = {"light": 180, "moderate": 300, "heavy": 415, "very-heavy": 520}[s["work"]]
    limit = 56.7 - 11.5 * math.log10(watts) if s["usedToHeat"] else 59.9 - 14.1 * math.log10(watts)
    out["niosh"] = law([yes(over(wbgt, limit), "limit-exceeded")])
    return out


def main() -> int:
    cases = compared = 0
    wrong: dict[tuple, list] = {}
    for line in sys.stdin:
        case = json.loads(line)
        cases += 1
        mine = expect(case)
        for name in sorted(set(mine) | set(case["laws"])):
            compared += 1
            a, b = mine.get(name), case["laws"].get(name)
            if a != b:
                key = (name, str(a), str(b))
                wrong.setdefault(key, [0, case])
                wrong[key][0] += 1
    print(f"{cases} random cases, {compared} law answers compared, {sum(v[0] for v in wrong.values())} differ")
    for (name, a, b), (n, case) in sorted(wrong.items(), key=lambda x: -x[1][0])[:20]:
        print(f"  {name}: {n} times. second derivation {a}; library {b}")
        print(f"    e.g. {case['date']} {case['hour']}:00 {case['setting']} {case['reading']}")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
