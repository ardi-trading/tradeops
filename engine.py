from dataclasses import dataclass, field, asdict
import json
from pathlib import Path


@dataclass
class Order:
    size: int
    filled: int = 0
    state: str = "OPEN"
    seen: list[str] = field(default_factory=list)

    def __post_init__(self):
        if not 0 < self.size <= 100:
            raise ValueError("risk cap")

    def event(self, key: str, kind: str, cumulative: int = 0) -> None:
        if key in self.seen or self.state in ("DONE", "REJECTED", "CANCELLED"):
            return
        if kind in ("fill", "sync"):
            if not self.filled <= cumulative <= self.size:
                raise ValueError("invalid cumulative quantity")
            self.filled = cumulative
            self.state = (
                "DONE"
                if cumulative == self.size
                else "PARTIAL" if cumulative else "OPEN"
            )
        elif kind == "retry":
            self.state = "PARTIAL" if self.filled else "OPEN"
        elif kind in ("disconnect", "delay", "downtime", "failure"):
            self.state = "HALTED"
        elif kind in ("reject", "cancel"):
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
    for i, name in enumerate(["failure", "retry", "fill", "sync"]):
        order.event(str(i), name, i * 10)
        print(order)
