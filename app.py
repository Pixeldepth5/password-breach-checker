"""Web page. Run: python app.py, then open http://localhost:5050

Runs on this computer only. The page sends the password to this local program,
which never stores or logs it and sends out 5 hash characters.
"""
from dataclasses import asdict

from flask import Flask, jsonify, render_template, request

from breach import BreachServiceError, check_password, suggest_password

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4096
# Refuse other host names, so a hostile website cannot point its domain at this app.
app.config["TRUSTED_HOSTS"] = ["localhost", "127.0.0.1"]


@app.get("/")
def home():
    return render_template("index.html")


def typed_password() -> str | None:
    data = request.get_json(silent=True)
    password = data.get("password") if isinstance(data, dict) else None
    return password if isinstance(password, str) and password else None


@app.post("/api/suggest")
def suggest():
    """Another idea. Made on this computer, so nothing is sent out."""
    password = typed_password()
    if password is None:
        return jsonify(error="Type a password first."), 400
    return jsonify(suggestion=suggest_password(password))


@app.post("/api/check")
def check():
    password = typed_password()
    if password is None:
        return jsonify(error="Type a password first."), 400
    try:
        return jsonify(asdict(check_password(password)))
    except BreachServiceError as err:
        return jsonify(error=str(err)), 502


@app.after_request
def protect(response):
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050)
