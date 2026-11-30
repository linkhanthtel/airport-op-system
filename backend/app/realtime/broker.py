"""In-process pub/sub for WebSocket clients.

Thread-safe: `publish` may be called from the event loop or from worker threads
(sync FastAPI routes, the automation runner). With a single API process this is
all that's needed; to scale out to several processes, swap this for Redis
pub/sub or PostgreSQL LISTEN/NOTIFY behind the same interface.
"""

import asyncio
import logging
from typing import Any

log = logging.getLogger(__name__)


class Broker:
    def __init__(self, queue_size: int = 200) -> None:
        self._subscribers: set[asyncio.Queue] = set()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._queue_size = queue_size

    def subscribe(self) -> asyncio.Queue:
        self._loop = asyncio.get_running_loop()
        queue: asyncio.Queue = asyncio.Queue(maxsize=self._queue_size)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        self._subscribers.discard(queue)

    @property
    def subscriber_count(self) -> int:
        return len(self._subscribers)

    def publish(self, event: dict[str, Any]) -> None:
        loop = self._loop
        if loop is None or loop.is_closed() or not self._subscribers:
            return
        for queue in list(self._subscribers):
            loop.call_soon_threadsafe(self._offer, queue, event)

    @staticmethod
    def _offer(queue: asyncio.Queue, event: dict[str, Any]) -> None:
        try:
            queue.put_nowait(event)
        except asyncio.QueueFull:
            log.warning("Dropping realtime event for a slow subscriber")


broker = Broker()
