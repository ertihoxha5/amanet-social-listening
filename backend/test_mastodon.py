import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from main import app
from mastodon import LIMIT, MAX_BYTES


def status(**overrides):
    return dict({
        "id": "42", "visibility": "public", "reblog": None,
        "content": "<p>What would you plant in a tiny garden?</p><script>hidden()</script><p>Herbs &amp; flowers?</p>",
        "url": "https://example.invalid/posts/42", "created_at": "2026-12-01T08:00:00Z",
        "sensitive": False, "spoiler_text": "",
    }, **overrides)


class LiveSearchTests(unittest.TestCase):
    api = TestClient(app)

    def request(self, reply):
        calls = []

        def handle(request):
            calls.append(request)
            if isinstance(reply, Exception):
                raise reply
            return reply

        client = httpx.Client(transport=httpx.MockTransport(handle))
        with patch("mastodon.httpx.Client", return_value=client) as factory:
            response = self.api.get("/api/live/search", params={"q": "#gardening"})
        factory.assert_called_once_with(timeout=10, follow_redirects=False, trust_env=False)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0].method, "GET")
        self.assertEqual(str(calls[0].url), f"https://mastodon.social/api/v1/timelines/tag/gardening?limit={LIMIT}")
        return response

    def test_normalization_and_filtering(self):
        rows = [status(), status(), status(id="2", visibility="unlisted"),
                status(id="3", reblog=status()), status(id="4", url="javascript:void(0)")]
        response = self.request(httpx.Response(200, json=rows))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "no-store")
        post, = response.json()
        self.assertEqual(post["id"], "mastodon.social:42")
        self.assertEqual(post["text"], "What would you plant in a tiny garden? Herbs & flowers?")
        self.assertEqual(post["timestamp"], rows[0]["created_at"])
        self.assertEqual(post["url"], rows[0]["url"])
        self.assertEqual(post["suggestion"]["status"], "Pending review")

    def test_empty_never_substitutes_demo_results(self):
        for rows in ([], [status(visibility="private")], [status(content="<p></p>")]):
            response = self.request(httpx.Response(200, json=rows))
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), [])

    def test_review_safeguards(self):
        for fields in ({"sensitive": True}, {"spoiler_text": "warning"},
                       {"content": "A tiny garden " + "x" * 550 + " bereavement"}):
            post, = self.request(httpx.Response(200, json=[status(**fields)])).json()
            self.assertEqual(post["suggestion"]["status"], "Do not contact")
            self.assertIsNone(post["suggestion"]["draft"])
            self.assertLessEqual(len(post["text"]), 500)
        post, = self.request(httpx.Response(200, json=[status(content="Photo of a pottery studio.")])).json()
        self.assertEqual(post["suggestion"]["status"], "Needs manual review")

    def test_upstream_failures_never_return_posts(self):
        for reply, code in [
            (httpx.ReadTimeout("synthetic timeout"), 503), (httpx.Response(429), 429),
            (httpx.Response(302, headers={"Location": "https://example.invalid"}), 503),
            (httpx.Response(500), 503), (httpx.Response(200, content=b"{"), 503),
            (httpx.Response(200, json={}), 503), (httpx.Response(200, json=[{}]), 503),
            (httpx.Response(200, content=b" " * MAX_BYTES + b"[]"), 503),
        ]:
            with self.subTest(reply=reply, code=code):
                response = self.request(reply)
                self.assertEqual(response.status_code, code)
                self.assertEqual(set(response.json()), {"detail"})

    def test_invalid_tags_never_contact_upstream(self):
        with patch("mastodon.httpx.Client") as client:
            for query in ("", "first home", "#two,#tags", "#a/b", "#" + "a" * 65):
                self.assertEqual(self.api.get("/api/live/search", params={"q": query}).status_code, 400)
            client.assert_not_called()
