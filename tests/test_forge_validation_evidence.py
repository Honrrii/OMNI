import json

import pytest

from backend.app.omni_core import omni_forge_service as forge
from backend.app.omni_core.forge_validation_evidence import inspect_validation_evidence


PROMPT = "Design a cable clip for a workshop cable, 30 mm long and 10 mm wide."


def test_opt_in_exports_matching_records_and_preserves_default(tmp_path, monkeypatch):
    root = tmp_path / "validation_runs"
    monkeypatch.setattr(forge, "FORGE_VALIDATION_OUTPUT_ROOT", root)

    normal = forge.run_omni_forge_validation(PROMPT)
    assert "evidence" not in normal
    assert not root.exists()

    response = forge.run_omni_forge_validation(PROMPT, export_evidence=True)
    evidence = response["evidence"]
    run_dir, = root.iterdir()
    mission = json.loads((run_dir / "mission.json").read_text(encoding="utf-8"))
    report = json.loads((run_dir / "validation_report.json").read_text(encoding="utf-8"))
    assert evidence["complete"] is True
    assert mission["run_id"] == report["run_id"] == evidence["run_id"] == run_dir.name
    assert mission["data"]["mission_text"] == PROMPT
    assert mission["data"] == report["data"]["mission"] == response["report"]["mission"]
    assert report["data"] == response["report"]
    assert evidence["validation_status"] == report["data"]["status"]


@pytest.mark.parametrize("filename", ["mission.json", "validation_report.json"])
@pytest.mark.parametrize("damage", ["missing", "malformed", "other_run"])
def test_incomplete_after_loss_corruption_or_cross_run_mix(tmp_path, monkeypatch, filename, damage):
    monkeypatch.setattr(forge, "FORGE_VALIDATION_OUTPUT_ROOT", tmp_path)
    original = forge.run_omni_forge_validation(PROMPT, export_evidence=True)["evidence"]
    run_dir = tmp_path / original["run_id"]
    path = run_dir / filename
    if damage == "missing":
        path.unlink()
    elif damage == "malformed":
        path.write_text("{", encoding="utf-8")
    else:
        other = forge.run_omni_forge_validation(PROMPT, export_evidence=True)["evidence"]
        assert other["run_id"] != original["run_id"]
        path.write_bytes((tmp_path / other["run_id"] / filename).read_bytes())

    evidence = inspect_validation_evidence(run_dir)
    assert evidence["complete"] is False
    assert evidence["missing_or_invalid"] == [filename]
    assert evidence["validation_status"] is None


def test_complete_evidence_is_not_a_validation_pass(tmp_path, monkeypatch):
    monkeypatch.setattr(forge, "FORGE_VALIDATION_OUTPUT_ROOT", tmp_path)
    # The service can record a blocked validation even though it ran normally.
    response = forge.run_omni_forge_validation("", export_evidence=True)
    assert response["status"] == "success"
    assert response["report"]["status"] == "blocked"
    assert response["evidence"]["complete"] is True
    assert response["evidence"]["validation_status"] == "blocked"


def test_same_run_id_does_not_hide_mismatched_missions(tmp_path, monkeypatch):
    monkeypatch.setattr(forge, "FORGE_VALIDATION_OUTPUT_ROOT", tmp_path)
    first = forge.run_omni_forge_validation(PROMPT, export_evidence=True)["evidence"]
    path = tmp_path / first["run_id"] / "mission.json"
    record = json.loads(path.read_text(encoding="utf-8"))
    record["data"]["mission_text"] = "Design a different workshop clip."
    path.write_text(json.dumps(record), encoding="utf-8")

    evidence = inspect_validation_evidence(path.parent)
    assert evidence["complete"] is False
    assert evidence["validation_status"] is None
