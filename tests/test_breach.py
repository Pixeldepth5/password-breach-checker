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


@pytest.mark.parametrize("typed,start,end", [
    ("tugboat7", "Tugboat-", "-7"),       # keeps the word and the number
    ("LAMP2024!", "Lamp-", "-2024"),
    ("password123", "", "-123"),          # a common word is not worth keeping
    ("password1234", "", ""),             # nor is a run
    ("a", "", ""),
    ("x" * 256, "", ""),
])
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


def test_new_idea_sends_nothing_out(service):
    client = app.test_client()
    ideas = {client.post("/api/suggest", json={"password": "tugboat7"}).json["suggestion"] for _ in range(5)}
    assert len(ideas) == 5 and service["sent"] == []
    assert client.post("/api/suggest", json={}).status_code == 400
