# Password Breach Checker

Checks if a password is on the list of known stolen passwords, without the password ever leaving your browser. If yours is stolen or too easy, it suggests a much stronger one.

**Try it: https://pixeldepth5.github.io/password-breach-checker/** (use a pretend password, like `password123`)

![The checker finding that "tugboat7" was leaked, and suggesting a stronger password](docs/screenshots/leaked.jpg)

The answer is in plain words, with an icon and a color. Beside it, the page shows the 5 characters that were sent and real leaked hashes that start the same way.

## How your password stays private

This uses **k-anonymity**: your request looks the same as many others, so nobody can tell which one is yours.

1. Your browser turns the password into a 40-character SHA-1 hash.
2. It sends only the first 5 characters to [Have I Been Pwned](https://haveibeenpwned.com/Passwords), over HTTPS.
3. The service replies with every leaked hash that starts with those 5, about 2,000 of them.
4. Your browser looks for an exact match in that reply.

For `password123` the hash starts with `CBFDA`, so `CBFDA` is all that is sent. The service never learns the password, the full hash, or if there was a match. This website has no server code, so there is nothing that could receive a password.

| Answer | Meaning |
|---|---|
| Found in known breaches (red) | It is in the breach data, with the number of times. Do not use it. |
| Not found, but easy to guess (amber) | It is not in the breach data, but it fails a strength check. |
| Not found in known breaches (green) | It also passes the strength checks. |
| The check could not be completed (gray) | The service could not be reached. It never guesses "safe". |

## Stronger password suggestions

| You type | It suggests something like |
|---|---|
| `tugboat7` | `Tugboat-film-pureness-ipad-defacing-7` |
| `password123` | `Surround-capably-sprung-schilling-123` |

It keeps your word and number so the new password is easier to remember. Those parts count for nothing, because attackers may already know them. The strength comes from 4 words picked at random from a list of 7,772, about 3.6 quadrillion combinations.

## The encrypted practice vault

![The unlocked vault, next to the encrypted text saved in the browser](docs/screenshots/vault.jpg)

The Vault page encrypts a list of pretend passwords with one master password.

- **Key:** PBKDF2 with SHA-256, 600,000 rounds and a random 16-byte salt.
- **Encryption:** AES-256-GCM with a new random IV on every save. Any change to the saved data is detected.
- **Storage:** only the encrypted data is saved, in this browser. The master password never is.
- **Rules:** the master password must pass the breach and strength checks. The vault locks after 2 minutes, or when you leave the page.

It is a demo for learning. Use a tested password manager for real passwords.

## Run it yourself

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python app.py               # the website, at http://localhost:5050
python cli.py               # the terminal version
python -m pytest            # 36 Python tests
node --test tests/          # 17 browser code tests, needs Node 22 or newer
```

| File | Job |
|---|---|
| `docs/check.js` | Hashing, matching, strength rules and suggestions, in the browser |
| `docs/vault-crypto.js` | The vault's encryption |
| `docs/` | The whole website, served by GitHub Pages |
| `breach.py`, `cli.py` | The same check for the terminal, in Python |
| `tests/cases.json` | Test cases both languages must pass, so they cannot drift apart |

## Security choices

- **A strict content policy.** The pages may only run their own scripts, and may only contact Have I Been Pwned.
- **No outside code.** No analytics, no scripts or fonts from other sites, and no crypto library. Encryption comes from the browser's own Web Crypto.
- **Padded replies.** The service adds filler rows, so the size of a reply gives nothing away.
- **Tested.** Tests prove that only 5 hash characters are sent, and that a separate crypto library can open the vault with the same recipe.

## Limits

- "Not found" means nobody has published it yet. It does not mean the password is safe.
- The strength rules are simple and can miss some weak passwords.
- The vault cannot protect you if someone controls your computer while it is open.
- PBKDF2 is what browsers have built in. Argon2id is harder to attack with graphics cards, but needs an outside library.
- Other GitHub Pages sites from this account share the same browser storage. They could read or erase the encrypted vault, but not open it without the master password.

## Credits

Breach data: [Have I Been Pwned](https://haveibeenpwned.com/Passwords) by Troy Hunt. Word list: [EFF long word list](https://www.eff.org/dice), CC BY 3.0 US, without its 4 hyphenated words. Font: Inter, [SIL Open Font License](docs/fonts/OFL.txt). Icons: [Phosphor](https://github.com/phosphor-icons/core), MIT License.
