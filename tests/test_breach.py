"""No test touches the network: the breach service is replaced with a fake."""
import hashlib
import json
from pathlib import Path

import pytest
import requests

import breach
from app import app


# Also used by check.test.mjs, so the Python and browser versions cannot drift apart
CASES = json.loads(Path(__file__).with_name("cases.json").read_text())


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


@pytest.mark.parametrize("password,failed", CASES["strength"])
def test_strength_rules(password, failed):
    assert [k for k, ok in breach.check_strength(password).items() if not ok] == failed


@pytest.mark.parametrize("password,digest", CASES["hashes"])
def test_hash_is_sha1(password, digest):
    assert "".join(breach.split_hash(password)) == digest


@pytest.mark.parametrize("reply", [requests.ConnectionError(), FakeReply("", ok=False), FakeReply("<html>")])
def test_service_failure_is_never_reported_as_safe(service, reply):
    service["reply"] = reply
    with pytest.raises(breach.BreachServiceError):
        breach.check_password("anything")


def test_spaces_and_unicode_are_kept(service):
    assert breach.split_hash(" a ") != breach.split_hash("a")
    breach.check_password("naïve lantern ☂ tugboat")


def test_web_server_cannot_receive_a_password():
    client = app.test_client()
    assert client.get("/").status_code == 200
    for path in ("/", "/api/check", "/api/suggest"):
        assert client.post(path, json={"password": "tugboat7"}).status_code in (404, 405)


@pytest.mark.parametrize("path", ["/breach.py", "/../breach.py", "/..%2fbreach.py", "/.git/config"])
def test_only_website_files_are_served(path):
    assert app.test_client().get(path).status_code == 404


def test_other_hostnames_are_refused():
    assert app.test_client().get("/", headers={"Host": "evil.example"}).status_code == 400


@pytest.mark.parametrize("typed,start,end", [*CASES["suggestions"], ("x" * 256, "", "")])
def test_suggestion_matches_what_was_typed(typed, start, end):
    suggestion = breach.suggest_password(typed)
    assert suggestion.startswith(start) and suggestion.endswith(end)
    assert "password" not in suggestion.lower() and "1234" not in suggestion


def test_suggestion_strength_comes_from_random_words():
    made = [breach.suggest_password("tugboat7") for _ in range(300)]
    words = set(breach.WORDS)
    assert len(set(made)) == 300
    for suggestion in made:
        hook, *picks, number = suggestion.split("-")
        assert len(picks) == breach.RANDOM_WORDS and set(picks) <= words
        assert all(breach.check_strength(suggestion).values())


def test_word_list_is_large_and_has_no_repeats():
    assert len(breach.WORDS) == len(set(breach.WORDS)) == 7772


def test_only_bad_passwords_get_a_suggestion(service):
    assert breach.check_password("Tr1cky!Lantern").suggestion is None
    assert breach.check_password("tugboat").suggestion
    service["reply"] = FakeReply(row("Tr1cky!Lantern", 3))
    assert breach.check_password("Tr1cky!Lantern").suggestion
