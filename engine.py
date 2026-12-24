from dataclasses import dataclass, field, asdict
import json
from pathlib import Path


@dataclass
class Order:
    size: int
    filled: int = 0
    state: str = "OPEN"
    fault: str = ""
    retries: int = 0
    seen: list[str] = field(default_factory=list)

    def __post_init__(self):
        if not 0 < self.size <= 100:
            raise ValueError("risk cap")

    def event(self, key: str, kind: str, cumulative: int = 0) -> None:
        if key in self.seen or self.state in ("DONE", "REJECTED", "CANCELLED"):
            return
        if self.state == "HALTED" and kind not in ("retry", "restore"):
            raise ValueError("restore connectivity first")
        if kind in ("fill", "sync"):
            if not self.filled <= cumulative <= self.size:
                raise ValueError("invalid cumulative quantity")
            self.filled = cumulative
            self.state = (
                "DONE"
                if cumulative == self.size
                else "PARTIAL" if cumulative else "OPEN"
            )
        elif kind in ("retry", "restore"):
            if self.state != "HALTED":
                raise ValueError("not halted")
            if kind == "retry":
                if self.retries >= 3:
                    raise ValueError("retry limit")
                self.retries += 1
                if self.fault == "downtime" or (
                    self.fault == "failure" and self.retries < 2
                ):
                    self.seen.append(key)
                    return
            else:
                self.retries = 0
            self.fault = ""
            self.state = "PARTIAL" if self.filled else "OPEN"
        elif kind in ("disconnect", "delay", "downtime", "failure"):
            self.fault = kind
            self.retries = 0
            self.state = "HALTED"
        elif kind in ("reject", "cancel"):
            if kind == "reject" and self.filled:
                raise ValueError("already accepted")
            self.state = "REJECTED" if kind == "reject" else "CANCELLED"
        else:
            raise ValueError(kind)
        self.seen.append(key)

    def checkpoint(self, path: Path) -> None:
        temp = path.with_suffix(".tmp")
        temp.write_text(json.dumps(asdict(self)))
        temp.replace(path)

    @classmethod
    def restore(cls, path: Path) -> "Order":
        return cls(**json.loads(path.read_text()))


if __name__ == "__main__":
    order = Order(30)
    for i, name in enumerate(["disconnect", "retry", "fill", "sync"]):
        order.event(str(i), name, i * 10)
        print(order)


@dataclass
class Desk:
    orders: dict[str, Order] = field(default_factory=dict)

    def submit(self, key: str, size: int) -> None:
        working = sum(
            o.size - o.filled
            for o in self.orders.values()
            if o.state in ("OPEN", "HALTED", "PARTIAL")
        )
        if key in self.orders or working + size > 150:
            raise ValueError("duplicate ID or outstanding limit")
        self.orders[key] = Order(size)
