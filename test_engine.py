import unittest
import engine as e


class Validation(unittest.TestCase):
    def test_restart(self):
        import tempfile

        with tempfile.TemporaryDirectory() as d:
            p = e.Path(d) / "order.json"
            x = e.Order(50)
            x.event("1", "fill", 20)
            x.event("2", "disconnect")
            x.checkpoint(p)
            y = e.Order.restore(p)
            y.event("3", "retry")
            y.event("1", "fill", 40)
            self.assertEqual(y.filled, 20)
            y.event("4", "sync", 50)
            y.event("5", "cancel")
            self.assertEqual(y.state, "DONE")

    def test_risk(self):
        with self.assertRaises(ValueError):
            e.Order(101)
        with self.assertRaises(ValueError):
            e.Order(2).event("x", "fill", 3)
