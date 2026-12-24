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

    def test_manual_recovery(self):
        x = e.Order(60)
        x.event("d", "downtime")
        for i in range(3):
            x.event(str(i), "retry")
            self.assertEqual(x.state, "HALTED")
        with self.assertRaises(ValueError):
            x.event("4", "retry")
        x.event("5", "restore")
        x.event("6", "sync", 40)
        self.assertEqual(x.filled, 40)

    def test_retry_duplicates(self):
        x = e.Order(50)
        x.event("a", "failure")
        x.event("b", "retry")
        x.event("b", "retry")
        self.assertEqual(x.state, "HALTED")
        x.event("c", "retry")
        self.assertEqual(x.state, "OPEN")

    def test_extension(self):
        desk = e.Desk()
        desk.submit("A", 100)
        with self.assertRaises(ValueError):
            desk.submit("B", 60)
        desk.orders["A"].event("1", "fill", 20)
        desk.submit("B", 60)
        self.assertEqual(desk.orders["B"].filled, 0)
