"""Core logic, shared by the terminal version and the web page.

k-anonymity: the password is hashed here with SHA-1 and only the first 5 of the
hash's 40 characters are sent to Have I Been Pwned. It replies with every leaked
hash that starts with those 5, and the match is made on this computer.
"""
import hashlib
import re
from dataclasses import dataclass

import requests

API = "https://api.pwnedpasswords.com/range/"
HEADERS = {
    "User-Agent": "password-breach-checker",
    # Asks for random filler rows, so the reply size gives nothing away either.
    "Add-Padding": "true",
}
SEQUENCES = ("abcdefghijklmnopqrstuvwxyz", "01234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm")
COMMON_WORDS = ("password", "letmein", "welcome", "admin", "iloveyou", "monkey", "dragon", "football")


class BreachServiceError(Exception):
    """The breach list could not be reached. Never treat this as "safe"."""


@dataclass
class Result:
    status: str         # "leaked", "weak" or "good"
    count: int          # times seen in known breaches
    prefix: str         # the only thing that was sent
    lookalikes: int     # leaked hashes that share the prefix
    checks: dict        # strength rules, True = passed


def split_hash(password: str) -> tuple[str, str]:
    digest = hashlib.sha1(password.encode("utf-8")).hexdigest().upper()
    return digest[:5], digest[5:]


def fetch_range(prefix: str) -> dict[str, int]:
    """Return {hash suffix: times seen} for every leaked hash with this prefix."""
    try:
        response = requests.get(API + prefix, headers=HEADERS, timeout=10)
        response.raise_for_status()
        rows = (line.split(":") for line in response.text.splitlines() if line)
        found = {suffix: int(count) for suffix, count in rows}
    except (requests.RequestException, ValueError) as err:
        raise BreachServiceError("Could not reach the breach list.") from err
    return {suffix: count for suffix, count in found.items() if count > 0}  # drop filler rows


def _has_easy_pattern(password: str) -> bool:
    text = password.lower()
    if re.search(r"(.)\1{3}", text) or any(word in text for word in COMMON_WORDS):
        return True
    runs = [s[i:i + 4] for seq in SEQUENCES for s in (seq, seq[::-1]) for i in range(len(s) - 3)]
    return any(run in text for run in runs)


def check_strength(password: str) -> dict[str, bool]:
    kinds = sum(bool(re.search(p, password)) for p in (r"[a-z]", r"[A-Z]", r"\d", r"[^A-Za-z\d]"))
    return {
        "long": len(password) >= 12,
        "mixed": kinds >= 3 or len(password) >= 20,  # a long passphrase needs no symbols
        "no_pattern": not _has_easy_pattern(password),
    }


def check_password(password: str) -> Result:
    if not password:
        raise ValueError("Type a password first.")
    prefix, suffix = split_hash(password)
    leaked = fetch_range(prefix)
    count = leaked.get(suffix, 0)
    checks = check_strength(password)
    status = "leaked" if count else "good" if all(checks.values()) else "weak"
    return Result(status, count, prefix, len(leaked), checks)
