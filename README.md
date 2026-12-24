# Password Breach Checker

Checks if a password is on the list of known stolen passwords, without ever sending the password anywhere. If yours is stolen or too easy, it suggests a much stronger one.

![The checker finding that "tugboat7" was leaked, and suggesting a stronger password](docs/leaked.jpg)

The page is made so anyone can follow it. Raccoon steals passwords. Lock checks if he has yours. The screen turns green, yellow or red, and a button reads the answer out loud.

## Run it

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python app.py          # then open http://localhost:5050
python cli.py          # or use it in the terminal
python -m pytest       # tests
```

## How your password stays private

This uses **k-anonymity**: your request looks the same as many others, so nobody can tell which one is yours.

1. Your computer turns the password into a 40-character SHA-1 hash.
2. It sends only the first 5 characters to [Have I Been Pwned](https://haveibeenpwned.com/Passwords).
3. The service replies with every leaked hash that starts with those 5, about 2,000 of them.
4. Your computer looks for an exact match in that reply.

For `password123` the hash starts with `CBFDA`, so `CBFDA` is all that is sent. The service never learns the password, the full hash, or if there was a match.

## The four answers

| Screen | Meaning |
|---|---|
| Red | Found in known breaches, with the number of times. Do not use it. |
| Yellow | Not found, but easy to guess. |
| Green | Not found, and it passes the strength checks. |
| Gray | The service could not be reached. It never guesses "safe". |

A password passes the strength checks if it has 12 or more characters, mixes three kinds of characters (or has 20 or more), and avoids common words and runs like `1234` or `aaaa`.

## Stronger password suggestions

| You type | It suggests something like |
|---|---|
| `tugboat7` | `Tugboat-film-pureness-ipad-defacing-7` |
| `password123` | `Surround-capably-sprung-schilling-123` |

It keeps your word and number so the new password is easier to remember. Those parts count for nothing, because attackers may already know them. Swapping letters, as in `P@ssw0rd`, does not help either, because attackers try that first.

The strength comes from 4 words picked at random from a list of 7,772. That gives about 3.6 quadrillion combinations. Suggestions are made on your computer with Python's `secrets` module and are never sent anywhere.

## Security choices

- **Runs on your computer only.** The server listens on `127.0.0.1` and refuses other host names.
- **Nothing is stored or logged.** Passwords go in the request body, never in a web address.
- **Padded replies.** The service adds random filler rows, so the size of a reply gives nothing away.
- **No outside scripts or fonts.** The page loads only its own files.
- **Tested.** One of the 28 tests proves that only 5 hash characters are sent.

## Limits

- "Not found" means nobody has published it yet. It does not mean the password is safe.
- The strength rules are simple and can miss some weak passwords.
- Do not host this version for other people. Visitors' passwords would travel to your server. A public version should do the hashing in the browser.

## Credits

Breach data: [Have I Been Pwned](https://haveibeenpwned.com/Passwords) by Troy Hunt. Word list: [EFF long word list](https://www.eff.org/dice), CC BY 3.0 US, without its 4 hyphenated words. Font: Fredoka, [SIL Open Font License](static/fonts/OFL.txt).
