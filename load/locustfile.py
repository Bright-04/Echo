"""A short load test that fails when the API errors or gets much slower.

Run load/seed.sql first. The limit is far above the normal response time, so it
catches a real regression and not a slow CI machine.
"""

import json
import os

import requests
from locust import HttpUser, between, events, task

WEB = os.environ.get("WEB_URL", "http://localhost:3000")
PASSWORD = os.environ.get("SEED_DEMO_PASSWORD", "demo-password")
MAX_P95_MS = int(os.environ.get("MAX_P95_MS", "300"))
MIN_REQUESTS = 200

tokens = []


@events.test_start.add_listener
def sign_in(environment, **_):
    """Signs in once per account, so password hashing is not part of the load."""
    for username in ("alice", "bob"):
        session = requests.Session()
        csrf = session.get(f"{WEB}/api/auth/csrf", timeout=10).json()["csrfToken"]
        session.post(
            f"{WEB}/api/auth/callback/credentials",
            data={"csrfToken": csrf, "username": username, "password": PASSWORD, "json": "true"},
            timeout=10,
        )
        tokens.append(session.get(f"{WEB}/api/auth/token", timeout=10).json()["token"])


@events.quitting.add_listener
def check_limits(environment, **_):
    total = environment.stats.total
    p95 = total.get_response_time_percentile(0.95) or 0
    problems = []
    if total.num_requests < MIN_REQUESTS:
        problems.append(f"only {total.num_requests} requests, expected at least {MIN_REQUESTS}")
    if total.num_failures:
        problems.append(f"{total.num_failures} requests failed")
    for entry in environment.stats.entries.values():
        entry_p95 = entry.get_response_time_percentile(0.95) or 0
        if entry_p95 > MAX_P95_MS:
            problems.append(f"{entry.method} {entry.name}: p95 {entry_p95:.0f} ms, limit {MAX_P95_MS} ms")
    print(f"{total.num_requests} requests, p95 {p95:.0f} ms: " + ("; ".join(problems) or "passed"))
    environment.process_exit_code = 1 if problems else 0
    if os.environ.get("LOAD_JSON_REPORT"):
        with open(os.environ["LOAD_JSON_REPORT"], "w", encoding="utf-8") as file:
            json.dump({"p95Ms": p95, "problems": problems}, file)


class Reader(HttpUser):
    wait_time = between(0.1, 0.5)

    def on_start(self):
        self.client.headers["Authorization"] = f"Bearer {tokens[id(self) // 16 % len(tokens)]}"
        channels = self.client.get("/channels").json()
        self.channel = next(c["id"] for c in channels if c["name"] == "general")
        self.cursor = None

    @task(5)
    def newest_messages(self):
        page = self.client.get(f"/channels/{self.channel}/messages", name="newest messages").json()
        self.cursor = page["nextCursor"]

    @task(3)
    def older_messages(self):
        if not self.cursor:
            return
        url = f"/channels/{self.channel}/messages?before={self.cursor}"
        self.cursor = self.client.get(url, name="older messages").json()["nextCursor"]

    @task(1)
    def lists(self):
        self.client.get("/servers")
        self.client.get("/channels")

    @task(1)
    def post_message(self):
        self.client.post(
            f"/channels/{self.channel}/messages", json={"content": "load"}, name="post message"
        )
