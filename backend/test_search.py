import unittest

from fastapi.testclient import TestClient

from main import app, suggest_reply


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

    def test_grounded_draft(self):
        post, = self.search("tiny garden")
        suggestion = post["suggestion"]
        self.assertEqual(suggestion["status"], "Pending review")
        self.assertIn("tiny garden", post["text"])
        self.assertIn("tiny garden", suggestion["draft"])

    def test_sensitive_result(self):
        post, = self.search("#bereavement")
        self.assertEqual(post["suggestion"]["status"], "Do not contact")
        self.assertIsNone(post["suggestion"]["draft"])
        self.assertIn("bereavement", post["suggestion"]["reason"])

    def test_sensitive_detail_takes_priority_over_topic(self):
        assessment = suggest_reply("Closing the pottery studio after a bereavement.")
        self.assertEqual(assessment.status, "Do not contact")
        self.assertIsNone(assessment.draft)

    def test_insufficient_context(self):
        post, = self.search("#update")
        self.assertEqual(post["suggestion"]["status"], "Needs manual review")
        self.assertIsNone(post["suggestion"]["draft"])
