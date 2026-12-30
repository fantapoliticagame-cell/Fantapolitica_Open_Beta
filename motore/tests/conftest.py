import httpx
import pytest


@pytest.fixture(autouse=True)
def niente_rete(monkeypatch):
    """Un test che esce in rete deve fallire subito, non interrogare i siti del Parlamento."""
    async def vietato(*_a, **_k):
        raise AssertionError("accesso alla rete in un test")
    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", vietato)
