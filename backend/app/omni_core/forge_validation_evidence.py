"""Local, opt-in evidence for a single Forge validation run."""

import json
from pathlib import Path
from tempfile import mkdtemp
from typing import Any

_MISSION_FILE = "mission.json"
_REPORT_FILE = "validation_report.json"


def inspect_validation_evidence(run_dir: Path) -> dict[str, Any]:
    """Check completeness independently of the recorded validation verdict."""
    missing_or_invalid = []
    records = {}
    for name in (_MISSION_FILE, _REPORT_FILE):
        try:
            record = json.loads((run_dir / name).read_text(encoding="utf-8"))
            if not isinstance(record, dict) or record.get("run_id") != run_dir.name:
                raise ValueError("not a record for this run")
            data = record.get("data")
            if not isinstance(data, dict):
                raise ValueError("record has no structured data")
            if name == _MISSION_FILE:
                if not isinstance(data.get("mission_text"), str):
                    raise ValueError("record has no structured mission")
            elif (
                data.get("status") not in ("pass", "warning", "blocked")
                or not isinstance(data.get("mission"), dict)
                or not all(
                    isinstance(data.get(key), list)
                    for key in ("passed_checks", "warnings", "blockers")
                )
            ):
                raise ValueError("record has no valid validation report")
            records[name] = data
        except (OSError, ValueError):
            missing_or_invalid.append(name)

    report = records.get(_REPORT_FILE)
    if _MISSION_FILE in records and report is not None:
        if report["mission"] != records[_MISSION_FILE]:
            missing_or_invalid.append(_REPORT_FILE)

    complete = not missing_or_invalid
    return {
        "run_id": run_dir.name,
        "directory": str(run_dir),
        "complete": complete,
        "missing_or_invalid": missing_or_invalid,
        "validation_status": report["status"] if complete else None,
    }


def export_validation_evidence(report: dict[str, Any], output_root: Path) -> dict[str, Any]:
    """Write records to a fresh run folder; never reuse prior evidence."""
    output_root.mkdir(parents=True, exist_ok=True)
    run_dir = Path(mkdtemp(prefix="forge-", dir=output_root))
    for name, data in ((_MISSION_FILE, report["mission"]), (_REPORT_FILE, report)):
        payload = {"run_id": run_dir.name, "data": data}
        (run_dir / name).write_text(
            json.dumps(payload, indent=2, allow_nan=False) + "\n", encoding="utf-8"
        )
    return inspect_validation_evidence(run_dir)
