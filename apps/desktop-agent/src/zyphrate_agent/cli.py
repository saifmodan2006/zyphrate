import json
import os
import time
from pathlib import Path
from typing import Annotated

import dns.exception
import httpx
import typer
from rich.console import Console

from . import core

app = typer.Typer(no_args_is_help=True, add_completion=False)
console = Console()
Server = Annotated[str, typer.Option(envvar="ZYPHRATE_SPEED_ORIGIN")]


def emit(data, as_json):
    if as_json:
        typer.echo(json.dumps(data, ensure_ascii=False))
    else:
        console.print_json(data=data)


def checked(operation):
    try:
        return operation()
    except (ValueError, httpx.HTTPError, dns.exception.DNSException, OSError) as error:
        typer.echo(str(error), err=True)
        raise typer.Exit(1) from error


@app.command()
def ping(
    server: Server = core.DEFAULT_SERVER,
    count: int = typer.Option(6, min=1, max=25),
    json_output: bool = typer.Option(False, "--json"),
):
    """Measure HTTP round-trip time to a configured node."""
    with core.new_client() as client:
        result = checked(
            lambda: core.intervals(client, core.checked_url(server), count)
        )
    emit(result, json_output)
    if not result["received"]:
        raise typer.Exit(2)


@app.command()
def speed(
    server: Server = core.DEFAULT_SERVER,
    budget: int = typer.Option(24, min=2, max=256),
    json_output: bool = typer.Option(False, "--json"),
):
    """Run and save a real transfer measurement. The budget is in MiB."""
    with core.new_client() as client:
        result = checked(lambda: core.speed(client, core.checked_url(server), budget))
    with core.database() as db:
        core.store(db, result, "speed")
    emit(result, json_output)


@app.command()
def dns(
    domain: str, record: str = "A", json_output: bool = typer.Option(False, "--json")
):
    """Query your device's configured DNS resolver."""
    emit(checked(lambda: core.dns_query(domain, record.upper())), json_output)


@app.command()
def network(json_output: bool = typer.Option(False, "--json")):
    """Print IP and link details for this device's interfaces."""
    emit(core.interfaces(), json_output)


@app.command()
def monitor(
    server: Server = core.DEFAULT_SERVER,
    interval: int = typer.Option(60, min=10, max=3600),
    api: str | None = typer.Option(None, envvar="ZYPHRATE_API_ORIGIN"),
    allow_lan_http: bool = typer.Option(
        False, help="Allow HTTP on an explicitly configured trusted LAN."
    ),
    once: bool = False,
    json_output: bool = typer.Option(False, "--json"),
):
    """Probe an authorized endpoint and optionally sync through a scoped credential."""
    base = checked(lambda: core.checked_url(server, allow_lan_http))
    api = checked(lambda: core.checked_url(api, allow_lan_http)) if api else None
    token = os.getenv("ZYPHRATE_NODE_TOKEN")
    if api and not token:
        typer.echo(
            "ZYPHRATE_NODE_TOKEN is required when an API origin is configured.",
            err=True,
        )
        raise typer.Exit(2)
    scope = core.scope_for(api, token) if api and token else None
    try:
        with core.database() as db, core.new_client() as client:
            while True:
                result = core.probe(client, base)
                core.store(db, result, "probe", scope=scope)
                emit(result, json_output)
                if api:
                    error = core.sync_probes(client, db, api, token)
                    if error:
                        typer.echo(error, err=True)
                if once:
                    return
                time.sleep(interval)
    except KeyboardInterrupt:
        return


@app.command()
def history(
    limit: int = typer.Option(30, min=1, max=500),
    json_output: bool = typer.Option(False, "--json"),
):
    """Show the newest measurements stored on this device."""
    with core.database() as db:
        rows = db.execute(
            "SELECT kind,body FROM samples ORDER BY created DESC LIMIT ?", (limit,)
        ).fetchall()
    emit([{"kind": kind, **json.loads(body)} for kind, body in rows], json_output)


@app.command()
def report(destination: Path, limit: int = typer.Option(100, min=1, max=500)):
    """Export recent local measurements as JSON to a new file."""
    with core.database() as db:
        rows = db.execute(
            "SELECT kind,body FROM samples ORDER BY created DESC LIMIT ?", (limit,)
        ).fetchall()
    try:
        with destination.open("x", encoding="utf-8") as handle:
            json.dump(
                [{"kind": kind, **json.loads(body)} for kind, body in rows],
                handle,
                indent=2,
            )
    except OSError as error:
        typer.echo(str(error), err=True)
        raise typer.Exit(1) from error
    typer.echo(str(destination))


@app.command()
def config(json_output: bool = typer.Option(False, "--json")):
    """Show effective environment-based settings without exposing credentials."""
    emit(
        {
            "server": os.getenv("ZYPHRATE_SPEED_ORIGIN", core.DEFAULT_SERVER),
            "database": os.getenv(
                "ZYPHRATE_AGENT_DB", str(Path.home() / ".zyphrate" / "agent.sqlite3")
            ),
            "cloudConfigured": bool(
                os.getenv("ZYPHRATE_API_ORIGIN") and os.getenv("ZYPHRATE_NODE_TOKEN")
            ),
        },
        json_output,
    )
