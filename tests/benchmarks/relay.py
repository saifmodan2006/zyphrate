"""Benchmark the SDK against a real Go endpoint through a paced local TCP relay."""

import argparse
import asyncio
import json
from pathlib import Path


class Pacer:
    def __init__(self, mbps):
        self.bytes_per_second = mbps * 1_000_000 / 8
        self.next = 0.0

    async def pace(self, size):
        clock = asyncio.get_running_loop().time
        # Preserve a small amount of credit when scheduler latency wakes a stream late.
        self.next = max(self.next, clock() - 0.003) + size / self.bytes_per_second
        await asyncio.sleep(max(0, self.next - clock()))


async def run_profile(rate, host, port, mode):
    upstream, downstream = Pacer(rate), Pacer(rate)

    async def copy(source, target, pacer):
        while data := await source.read(32_768):
            await pacer.pace(len(data))
            target.write(data)
            await target.drain()

    async def relay(incoming, outgoing):
        try:
            reader, writer = await asyncio.open_connection(host, port)
        except OSError:
            outgoing.close()
            return
        tasks = [
            asyncio.create_task(copy(incoming, writer, upstream)),
            asyncio.create_task(copy(reader, outgoing, downstream)),
        ]
        try:
            await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        finally:
            for task in tasks:
                task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            outgoing.close()
            writer.close()

    server = await asyncio.start_server(relay, "127.0.0.1", 0)
    relay_port = server.sockets[0].getsockname()[1]
    script = Path(__file__).with_name("sdk.mts")
    async with server:
        command = await asyncio.create_subprocess_exec(
            "node",
            str(script),
            f"http://127.0.0.1:{relay_port}",
            mode,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        output, error = await command.communicate()
        if command.returncode:
            return {"target": rate, "mode": mode, "error": error.decode().strip()}
    return {"target": rate, "mode": mode, **json.loads(output)}


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server-host", default="127.0.0.1")
    parser.add_argument("--server-port", type=int, default=8080)
    parser.add_argument("--rates", type=int, nargs="+", default=[10, 25, 50, 100, 250, 500])
    parser.add_argument("--output", type=Path)
    options = parser.parse_args()
    rows = []
    for rate in options.rates:
        row = await run_profile(
            rate, options.server_host, options.server_port, "standard" if rate <= 250 else "expert"
        )
        rows.append(row)
        print(json.dumps(row), flush=True)
    if options.output:
        options.output.write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")
    if any("error" in row for row in rows):
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
