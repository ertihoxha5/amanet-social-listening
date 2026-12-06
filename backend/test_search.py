import unittest

from fastapi.testclient import TestClient

from main import app


class SearchTests(unittest.TestCase):
    client = TestClient(app)

    def search(self, query):
        response = self.client.get("/api/search", params={"q": query})
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_keyword_phrase(self):
        self.assertEqual([p["id"] for p in self.search("first home")], ["garden", "studio"])

    def test_full_hashtag_case_and_whitespace(self):
        self.assertEqual([p["id"] for p in self.search("  #NEWbusiness  ")], ["bakery", "studio"])

    def test_any_term_once_per_post(self):
        posts = self.search(" FIRST HOME , , #NewBusiness, first home ")
        self.assertEqual([p["id"] for p in posts], ["garden", "bakery", "studio"])
        self.assertEqual(posts[-1]["matched_terms"], ["first home", "#newbusiness"])

    def test_empty(self):
        for query in ("", " ", " , , "):
            with self.subTest(q=query):
                self.assertEqual(self.client.get("/api/search", params={"q": query}).status_code, 400)

    def test_no_results(self):
        self.assertEqual(self.search("lunar observatory"), [])
