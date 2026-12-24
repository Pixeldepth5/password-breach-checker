"""Terminal version. Run: python cli.py (your typing stays hidden)."""
from getpass import getpass

from breach import BreachServiceError, check_password

TIPS = {
    "long": "Use at least 12 characters.",
    "mixed": "Mix letters, numbers and symbols, or use 20+ characters.",
    "no_pattern": "Avoid common words and runs like 1234, qwerty or aaaa.",
}


def main() -> None:
    try:
        result = check_password(getpass("Password to check (hidden): "))
    except (ValueError, BreachServiceError) as err:
        raise SystemExit(str(err))
    if result.status == "leaked":
        print(f"LEAKED: seen {result.count:,} times in known breaches. Do not use it.")
    elif result.status == "weak":
        print("NOT LEAKED, BUT WEAK: it is not in known breaches, but it is easy to guess.")
    else:
        print("GOOD: not in known breaches, and it passes the strength checks.")
    for name, passed in result.checks.items():
        if not passed:
            print(f"  - {TIPS[name]}")
    if result.suggestion:
        print(f"Try this instead: {result.suggestion}")
    print(f"Only this was sent: {result.prefix} (5 of 40 hash characters)")


if __name__ == "__main__":
    main()
