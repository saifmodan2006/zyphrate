import pytest
from typer.testing import CliRunner

from zyphrate_agent import core
from zyphrate_agent.cli import app


def test_remote_cleartext_is_opt_in():
    assert core.checked_url("http://127.0.0.1:8080") == "http://127.0.0.1:8080"
    with pytest.raises(ValueError):
        core.checked_url("http://example.org")
    with pytest.raises(ValueError):
        core.checked_url("https://name:secret@example.org")
    assert core.checked_url("https://example.org/") == "https://example.org"


def test_history_exports_and_do_not_overwrite(tmp_path, monkeypatch):
    monkeypatch.setenv("ZYPHRATE_AGENT_DB", str(tmp_path / "data.sqlite3"))
    with core.database() as database:
        core.store(
            database,
            {"timestamp": core.timestamp(), "latencyMs": 8, "available": True},
            "probe",
        )
    runner = CliRunner()
    result = runner.invoke(app, ["history", "--json"])
    assert result.exit_code == 0 and '"latencyMs": 8' in result.stdout
    destination = tmp_path / "report.json"
    assert runner.invoke(app, ["report", str(destination)]).exit_code == 0
    assert runner.invoke(app, ["report", str(destination)]).exit_code == 1
