import asyncio
import struct
from typing import Final

CHUNK_BYTES: Final = 64 * 1024
REPLY_BYTES: Final = 4096


class ScanUnavailableError(Exception):
    pass


async def exchange(data: bytes, host: str, port: int) -> str:
    reader, writer = await asyncio.open_connection(host, port)
    try:
        writer.write(b"zINSTREAM\0")
        for start in range(0, len(data), CHUNK_BYTES):
            chunk = data[start : start + CHUNK_BYTES]
            writer.write(struct.pack("!I", len(chunk)) + chunk)
        writer.write(struct.pack("!I", 0))
        await writer.drain()
        return (await reader.read(REPLY_BYTES)).rstrip(b"\0").decode("utf-8", "replace").strip()
    finally:
        writer.close()


async def find_malware(data: bytes, host: str, port: int, timeout_seconds: float) -> str | None:
    try:
        reply = await asyncio.wait_for(exchange(data, host, port), timeout_seconds)
    except (OSError, TimeoutError) as error:
        raise ScanUnavailableError(str(error) or type(error).__name__) from error
    if reply.endswith("OK"):
        return None
    if reply.endswith("FOUND"):
        return reply.removeprefix("stream:").removesuffix("FOUND").strip()
    raise ScanUnavailableError(reply)
