"""Opens the website on this computer. Run: python app.py, then http://localhost:5050

It only hands out the files in docs/, the same ones GitHub Pages serves. There is
nothing here that can receive a password: all the checking happens in the browser.
"""
from flask import Flask

app = Flask(__name__, static_folder="docs", static_url_path="")
# Refuse other host names, so a hostile website cannot point its domain at this app.
app.config["TRUSTED_HOSTS"] = ["localhost", "127.0.0.1"]


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.after_request
def protect(response):
    response.headers["Content-Security-Policy"] = "frame-ancestors 'none'"  # the pages set the rest
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-cache"
    return response


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050)
