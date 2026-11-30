import asyncio
import contextlib

import jwt
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.core.security import decode_access_token
from app.db.session import SessionLocal
from app.models import User
from app.realtime.broker import broker

router = APIRouter()


def _authenticate(token: str | None) -> User | None:
    if not token:
        return None
    try:
        user_id = int(decode_access_token(token)["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    with SessionLocal() as db:
        user = db.get(User, user_id)
        return user if user and user.is_active else None


@router.websocket("/ws")
async def live_updates(websocket: WebSocket, token: str | None = None):
    """Push channel for the UI. Browsers can't set headers on WebSockets, so
    the JWT is passed as `?token=`."""
    user = await asyncio.to_thread(_authenticate, token)
    if user is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await websocket.accept()
    queue = broker.subscribe()
    await websocket.send_json({"type": "hello", "user_id": user.id})

    async def pump_events():
        while True:
            await websocket.send_json(await queue.get())

    async def watch_client():
        # Also answers keep-alive pings from the client.
        while True:
            if await websocket.receive_text() == "ping":
                await websocket.send_json({"type": "pong"})

    tasks = [asyncio.create_task(pump_events()), asyncio.create_task(watch_client())]
    try:
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    except WebSocketDisconnect:
        pass
    finally:
        for t in tasks:
            t.cancel()
        for t in tasks:
            with contextlib.suppress(asyncio.CancelledError, WebSocketDisconnect, Exception):
                await t
        broker.unsubscribe(queue)
