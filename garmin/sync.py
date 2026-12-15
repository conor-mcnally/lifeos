#!/usr/bin/env python3
"""Garmin Connect → LifeOS sync.

Fetches today's health numbers from Garmin Connect and writes them to
garmin/garmin.json, which the dashboard reads. Usually the dashboard runs
this for you (Connect Garmin, Sync now); from a terminal:

    npm run garmin:login   log in (asks for email, password, MFA code)
    npm run garmin         sync once

Login saves a token in .garminconnect in your home folder (readable only by
you). Your password is never saved. Runs on macOS, Windows and Linux; the
npm scripts and the dashboard pick the right Python (3.12+) for you. Uses the unofficial `garminconnect` library,
since Garmin has no official API for personal accounts.
"""

import argparse
import datetime as dt
import getpass
import json
import os
import sys
import time
from pathlib import Path

from garminconnect import (
    Garmin,
    GarminConnectAuthenticationError,
    GarminConnectTooManyRequestsError,
)

TOKENS = os.path.expanduser(os.getenv("GARMINTOKENS", "~/.garminconnect"))
# Data goes in the shared data folder (~/.lifeos/garmin), next to the dashboard's own
DATA = Path(os.path.expanduser(os.getenv("LIFEOS_DIR", "~/.lifeos"))) / "garmin"
OUT = DATA / "garmin.json"           # today
HISTORY = DATA / "history.json"      # every day synced, for the weekly review
HISTORY_DAYS = 28        # fill in days Garmin already has, this far back…
BACKFILL_PER_SYNC = 8    # …a few at a time, to go easy on Garmin
MIN_INTERVAL = 5  # minutes; Garmin rate-limits aggressive polling


class NotLoggedIn(Exception):
    pass


# ── Login ─────────────────────────────────────────────────────────────

def login() -> None:
    print("Log in to Garmin Connect. Your password is used once and not saved.\n")
    email = input("Garmin email: ").strip()
    password = getpass.getpass("Garmin password: ")
    api = Garmin(
        email,
        password,
        prompt_mfa=lambda: input("Garmin sent you a code. Enter it here: ").strip(),
    )
    api.login(TOKENS)
    print(f"\nLogged in. Token saved in {TOKENS}")
    print("Now run:  npm run garmin")


# Used by the dashboard's Connect Garmin dialog (via the dev server). Details
# arrive as JSON on stdin, never in arguments, and the result is one line of
# JSON on stdout: {"status": "ok"|"needs_mfa"|"error", ...}.

def _friendly(e: Exception) -> str:
    text = str(e)
    if isinstance(e, GarminConnectTooManyRequestsError):
        return "Garmin says there have been too many login attempts. Wait a few minutes and try again."
    if isinstance(e, GarminConnectAuthenticationError) and "401" in text:
        return "Garmin didn't accept that email and password."
    return text or e.__class__.__name__


def _finish(api: Garmin) -> dict:
    api.client.dump(TOKENS)  # save the login token; this login mode doesn't do it itself
    return {"status": "ok", "name": api.get_full_name()}


def login_json() -> dict:
    details = json.loads(sys.stdin.read() or "{}")
    api = Garmin(details.get("email", "").strip(), details.get("password", ""), return_on_mfa=True)
    status, state = api.login()
    if status == "needs_mfa":
        return {"status": "needs_mfa", "state": state}
    return _finish(api)


def resume_json() -> dict:
    details = json.loads(sys.stdin.read() or "{}")
    api = Garmin()
    api.resume_login(details["state"], str(details.get("code", "")).strip())
    return _finish(api)


def run_json(fn) -> int:
    try:
        result = fn()
    except Exception as e:  # noqa: BLE001 — reported to the dashboard
        result = {"status": "error", "error": _friendly(e)}
    print(json.dumps(result))
    return 0 if result["status"] != "error" else 1


def connect() -> Garmin:
    api = Garmin()
    try:
        api.login(TOKENS)
    except GarminConnectAuthenticationError as e:
        raise NotLoggedIn(str(e)) from e
    return api


# ── Fetch ─────────────────────────────────────────────────────────────

def _safe(fn, *args):
    """Call one Garmin endpoint; a failure in one shouldn't sink the rest."""
    try:
        return fn(*args) or {}
    except (GarminConnectAuthenticationError, GarminConnectTooManyRequestsError):
        raise
    except Exception as e:  # noqa: BLE001 — any other endpoint error
        print(f"  ! {fn.__name__} failed: {e}", file=sys.stderr)
        return {}


def _num(value, scale=1.0, digits=None):
    """Garmin uses None or negative sentinels (-1, -2) for 'no data'."""
    if not isinstance(value, (int, float)) or value < 0:
        return None
    if scale != 1:
        value = value * scale
    if digits == 0:
        return int(round(value))
    return round(value, digits) if digits is not None else value


def _clock(local_ms):
    """Garmin's "local" timestamps are your wall-clock time stored as if UTC."""
    if not isinstance(local_ms, (int, float)) or local_ms <= 0:
        return None
    return dt.datetime.fromtimestamp(local_ms / 1000, dt.timezone.utc).strftime("%H:%M")


def fetch(api: Garmin, day: str) -> dict:
    summary = _safe(api.get_user_summary, day)
    sleep = _safe(api.get_sleep_data, day).get("dailySleepDTO") or {}
    hrv = _safe(api.get_hrv_data, day).get("hrvSummary") or {}
    hydration = _safe(api.get_hydration_data, day)

    sleep_score = ((sleep.get("sleepScores") or {}).get("overall") or {}).get("value")
    hours = lambda key: _num(sleep.get(key), 1 / 3600, 2)

    return {
        "date": day,
        "account": api.get_full_name(),
        "syncedAt": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "steps": _num(summary.get("totalSteps")),
        "stepGoal": _num(summary.get("dailyStepGoal")),
        "sleepHours": _num(sleep.get("sleepTimeSeconds"), 1 / 3600, 1),
        "sleepScore": _num(sleep_score),
        # When you fell asleep and woke up (your local time, "HH:MM")
        "bedtime": _clock(sleep.get("sleepStartTimestampLocal")),
        "wakeTime": _clock(sleep.get("sleepEndTimestampLocal")),
        "deepHours": hours("deepSleepSeconds"),
        "lightHours": hours("lightSleepSeconds"),
        "remHours": hours("remSleepSeconds"),
        "awakeHours": hours("awakeSleepSeconds"),
        "restingHr": _num(summary.get("restingHeartRate")),
        "hrv": _num(hrv.get("lastNightAvg"), digits=0),
        "hrvWeekly": _num(hrv.get("weeklyAvg"), digits=0),
        "hrvStatus": hrv.get("status"),
        "bodyBattery": _num(summary.get("bodyBatteryMostRecentValue")),
        "stress": _num(summary.get("averageStressLevel")),
        "activeCalories": _num(summary.get("activeKilocalories"), digits=0),
        "waterLitres": _num(hydration.get("valueInML"), 1 / 1000, 2),
    }


def _write_json(path: Path, data) -> None:
    # Write to a temp file then rename, so the dashboard never reads half a file
    # (readable only by you: it's health data)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.touch(mode=0o600)
    tmp.chmod(0o600)
    tmp.write_text(json.dumps(data, indent=2) + "\n")
    os.replace(tmp, path)


def write(data: dict) -> None:
    _write_json(OUT, data)


def read_history() -> dict:
    try:
        return json.loads(HISTORY.read_text()).get("days", {})
    except (OSError, ValueError):
        return {}


def save_history(days: dict) -> None:
    _write_json(HISTORY, {"days": dict(sorted(days.items()))})


def _is_final(record: dict) -> bool:
    """A day is complete once it was synced after it ended."""
    return record.get("syncedAt", "")[:10] > record.get("date", "")


def days_to_fill(history: dict, today: dt.date) -> list:
    """Past days missing from the history or synced before they ended, newest first."""
    past = [(today - dt.timedelta(days=i)).isoformat() for i in range(1, HISTORY_DAYS + 1)]
    return [d for d in past if d not in history or not _is_final(history[d])][:BACKFILL_PER_SYNC]


def describe(d: dict) -> str:
    parts = []
    if d["steps"] is not None:
        parts.append(f"{d['steps']:,} steps")
    if d["sleepHours"] is not None:
        parts.append(f"{d['sleepHours']}h sleep")
    if d["restingHr"] is not None:
        parts.append(f"RHR {d['restingHr']}")
    if d["bodyBattery"] is not None:
        parts.append(f"battery {d['bodyBattery']}")
    return " · ".join(parts) or "no data for today yet"


def sync_once(api: Garmin) -> None:
    today = dt.date.today()
    data = fetch(api, today.isoformat())
    write(data)

    # Keep every day in the history, and fill in recent days it's missing
    history = read_history()
    history[data["date"]] = data
    filled = 0
    for day in days_to_fill(history, today):
        history[day] = fetch(api, day)
        filled += 1
    save_history(history)

    extra = f" (+{filled} earlier days)" if filled else ""
    print(f"{dt.datetime.now():%H:%M} synced: {describe(data)}{extra}")


# ── Main ──────────────────────────────────────────────────────────────

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", nargs="?", choices=["login", "resume", "sync"], default="sync")
    parser.add_argument("--json", action="store_true",
                        help="login/resume: read details as JSON on stdin, reply in JSON (used by the dashboard)")
    parser.add_argument("--watch", type=float, metavar="MINUTES",
                        help="keep syncing every MINUTES (minimum %d)" % MIN_INTERVAL)
    args = parser.parse_args()

    try:
        if args.command == "login":
            if args.json:
                return run_json(login_json)
            login()
            return 0
        if args.command == "resume":
            return run_json(resume_json)

        api = connect()
        if not args.watch:
            sync_once(api)
            return 0

        interval = max(args.watch, MIN_INTERVAL)
        print(f"Syncing every {interval:g} minutes. Press Ctrl+C to stop.")
        while True:
            try:
                sync_once(api)
            except GarminConnectTooManyRequestsError:
                print("Garmin says too many requests; waiting until next round.", file=sys.stderr)
            except GarminConnectAuthenticationError:
                raise
            except Exception as e:  # noqa: BLE001 — network blips etc.: keep going
                print(f"Sync failed ({e}); will retry next round.", file=sys.stderr)
            time.sleep(interval * 60)

    except NotLoggedIn:
        print("Not logged in to Garmin yet. Run:  npm run garmin:login", file=sys.stderr)
        return 1
    except GarminConnectAuthenticationError as e:
        print(f"Garmin login problem: {e}\nRun:  npm run garmin:login", file=sys.stderr)
        return 1
    except GarminConnectTooManyRequestsError as e:
        print(f"{e}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("\nStopped.")
        return 0


if __name__ == "__main__":
    sys.exit(main())
