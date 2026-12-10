import unittest

import reviews


class ReviewsTest(unittest.TestCase):
    def test_counts_each_theme_once_per_text(self):
        counts = reviews.themes_in(["Too expensive and the price keeps rising", "App crashes, support never replied"])
        self.assertEqual(counts["pricing"], 1)
        self.assertEqual(counts["bugs"], 1)
        self.assertEqual(counts["support"], 1)

    def test_drops_themes_nobody_mentions(self):
        self.assertNotIn("sync", reviews.themes_in(["slow"]))

    def test_reads_stars_and_skips_the_app_entry(self):
        feed = {"feed": {"entry": [
            {"im:name": {"label": "App"}},
            {"im:rating": {"label": "1"}, "title": {"label": "Bad"}, "content": {"label": "Charged twice"}},
        ]}}
        self.assertEqual(reviews.parse_rss_reviews(feed), [{"stars": 1, "title": "Bad", "text": "Charged twice"}])

    def test_reads_a_single_entry_feed(self):
        feed = {"feed": {"entry": {"im:rating": {"label": "5"}, "title": {"label": "ok"}, "content": {"label": "x"}}}}
        self.assertEqual(len(reviews.parse_rss_reviews(feed)), 1)

    def test_reads_play_rating_from_ld_json(self):
        page = ('<script type="application/ld+json">{"name":"X","aggregateRating":'
                '{"ratingValue":"3.456","ratingCount":"120"}}</script>')
        self.assertEqual(reviews.parse_play_rating(page), {"name": "X", "rating": 3.46, "ratings": 120})

    def test_blends_ratings_by_count(self):
        score = reviews.blended_score([{"rating": 4.0, "ratings": 300}, {"rating": 2.0, "ratings": 100}, {}])
        self.assertEqual(score, 3.5)

    def test_no_score_without_ratings(self):
        self.assertIsNone(reviews.blended_score([{"found": False}]))

    def test_one_failing_source_is_reported_not_raised(self):
        errors = {}
        result = reviews.safely("hn", errors, lambda: 1 / 0)
        self.assertEqual(result, {"found": False})
        self.assertIn("ZeroDivisionError", errors["hn"])

    def test_trustpilot_skips_without_a_key(self):
        result = reviews.trustpilot("getjobber.com", None)
        self.assertFalse(result["found"])
        self.assertIn("TRUSTPILOT_API_KEY", result["skipped"])

    def test_reads_trustpilot_unit_with_nested_review_count(self):
        unit = {"displayName": "Jobber", "trustScore": 2.1, "stars": 2, "numberOfReviews": {"total": 143}}
        self.assertEqual(reviews.parse_trustpilot_unit(unit),
                         {"name": "Jobber", "trust_score": 2.1, "rating": 2, "ratings": 143})

    def test_reads_trustpilot_reviews(self):
        payload = {"reviews": [{"stars": 1, "title": "Scam", "text": "Charged after cancel"}]}
        self.assertEqual(reviews.parse_trustpilot_reviews(payload),
                         [{"stars": 1, "title": "Scam", "text": "Charged after cancel"}])


if __name__ == "__main__":
    unittest.main()
