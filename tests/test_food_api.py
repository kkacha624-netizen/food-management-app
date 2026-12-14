import sqlite3
from pathlib import Path

import pytest

from src.food_api import initialize, lookup, main, record, summary, undo

A = "0000000000017"
B = "0000000000024"
D = "2026-12-14"
OTHER = "2026-12-15"


@pytest.fixture
def db():
    conn = sqlite3.connect(":memory:")
    initialize(conn)
    yield conn
    conn.close()


@pytest.mark.parametrize("code", ["0" * 13, "１" * 13, "123", "' OR 1=1 --", " " + A])
def test_lookup(db, code):
    with pytest.raises(ValueError):
        record(db, D, code, 1)
    assert summary(db, D) == ([], 0)
    assert lookup(A)[1] == 180


@pytest.mark.parametrize(
    "day,n", [(D, 0), (D, 100), (D, 1.5), ("2026-02-29", 1), ("20261214", 1)]
)
def test_record(db, day, n):
    with pytest.raises(ValueError):
        record(db, day, A, n)
    assert summary(db, D) == ([], 0)


def test_summary(db):
    assert summary(db, D) == ([], 0)
    for day, code, n in [(D, A, 2), (OTHER, B, 3), (D, A, 1)]:
        record(db, day, code, n)
    rows, total = summary(db, D)
    assert [r[0] for r in rows] == [1, 3]
    assert total == 540


def test_summary_lean(db):
    fixture = Path(__file__).parents[1] / "formal/reference.txt"
    values = fixture.read_text().splitlines()
    assert len(values) == 100
    for n, expected in enumerate(values):
        db.execute("DELETE FROM meals")
        if n:
            record(db, D, A, n)
        record(db, OTHER, B, 3)
        record(db, D, B, 1)
        assert summary(db, D)[1] == int(expected)


def test_undo(db):
    key = record(db, D, A, 1)
    with pytest.raises(ValueError):
        undo(db, OTHER, key)
    undo(db, D, key)
    assert summary(db, D) == ([], 0)
    assert record(db, D, B, 1) > key


def test_cli(tmp_path, capsys):
    args = ["--db", str(tmp_path / "test.sqlite3")]
    assert main(args + ["add", D, A, "2"]) == 0
    assert main(args + ["show", D]) == 0
    assert "360 kcal" in capsys.readouterr().out
    assert main(args + ["add", D, A, "0"]) == 1
    assert main(["--db", str(tmp_path), "show", D]) == 1
    assert str(tmp_path) not in capsys.readouterr().err
