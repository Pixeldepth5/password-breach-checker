"""No test touches the network: the breach service is replaced with a fake."""
import hashlib

import pytest
import requests

import breach
from app import app


class FakeReply:
    def __init__(self, text, ok=True):
        self.text, self.ok = text, ok

    def raise_for_status(self):
        if not self.ok:
            raise requests.HTTPError("503")


@pytest.fixture
def service(monkeypatch):
    """Records what is sent and replies with whatever a test sets."""
    state = {"sent": [], "reply": FakeReply("")}

    def fake_get(url, **kwargs):
        state["sent"].append((url, kwargs))
        if isinstance(state["reply"], Exception):
            raise state["reply"]
        return state["reply"]

    monkeypatch.setattr(breach.requests, "get", fake_get)
    return state


def row(password, count):
    return f"{hashlib.sha1(password.encode()).hexdigest().upper()[5:]}:{count}"


def test_only_five_hash_characters_are_sent(service):
    password = "correct-Horse-battery-7"
    breach.check_password(password)
    [(url, kwargs)] = service["sent"]
    digest = hashlib.sha1(password.encode()).hexdigest().upper()
    assert url == breach.API + digest[:5]
    assert password not in str((url, kwargs)) and digest[5:] not in str((url, kwargs))


def test_leaked_password_reports_count(service):
    service["reply"] = FakeReply("0" * 35 + ":4\r\n" + row("password123", 2266677))
    r = breach.check_password("password123")
    assert (r.status, r.count, r.prefix, r.lookalikes) == ("leaked", 2266677, "CBFDA", 2)


def test_filler_rows_are_not_leaks(service):
    service["reply"] = FakeReply(row("Tr1cky!Lantern", 0))
    r = breach.check_password("Tr1cky!Lantern")
    assert (r.status, r.count, r.lookalikes) == ("good", 0, 0)


def test_leaked_beats_strong(service):
    service["reply"] = FakeReply(row("Tr1cky!Lantern", 1))
    assert breach.check_password("Tr1cky!Lantern").status == "leaked"


@pytest.mark.parametrize("password,failed", [
    ("Ab1!xyz", {"long"}),
    ("lanternumbrella", {"mixed"}),
    ("Blue1234Lantern!", {"no_pattern"}),
    ("MyPassword!Lamp7", {"no_pattern"}),
    ("Laaaamp!Lantern7", {"no_pattern"}),
    ("lantern umbrella tugboat", set()),
    ("Tr1cky!Lantern", set()),
])
def test_strength_rules(password, failed):
    assert {k for k, ok in breach.check_strength(password).items() if not ok} == failed


@pytest.mark.parametrize("reply", [requests.ConnectionError(), FakeReply("", ok=False), FakeReply("<html>")])
def test_service_failure_is_never_reported_as_safe(service, reply):
    service["reply"] = reply
    with pytest.raises(breach.BreachServiceError):
        breach.check_password("anything")
    response = app.test_client().post("/api/check", json={"password": "anything"})
    assert response.status_code == 502 and "status" not in response.json


def test_spaces_and_unicode_are_kept(service):
    assert breach.split_hash(" a ") != breach.split_hash("a")
    breach.check_password("naïve lantern ☂ tugboat")


def test_api_rejects_bad_input(service):
    client = app.test_client()
    for body in ({}, {"password": ""}, {"password": 5}, ["x"]):
        assert client.post("/api/check", json=body).status_code == 400
    assert client.post("/api/check", data="password=x").status_code == 400
    assert service["sent"] == []


def test_api_answer_never_contains_password_or_full_hash(service):
    response = app.test_client().post("/api/check", json={"password": "Tr1cky!Lantern"})
    assert response.headers["Cache-Control"] == "no-store"
    assert "Tr1cky" not in response.text and breach.split_hash("Tr1cky!Lantern")[1] not in response.text


def test_other_hostnames_are_refused():
    assert app.test_client().get("/", headers={"Host": "evil.example"}).status_code == 400
