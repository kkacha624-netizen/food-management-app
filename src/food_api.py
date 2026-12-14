"""Local meal ledger. Run with python -m src.food_api."""

import argparse
import re
import sqlite3
import sys
from contextlib import closing
from datetime import date
from pathlib import Path

FOODS = {
    "0000000000017": ("おにぎり", 180),
    "0000000000024": ("ヨーグルト", 90),
    "0000000000031": ("野菜スープ", 65),
}


def lookup(code: str) -> tuple[str, int]:
    if not re.fullmatch("[0-9]{13}", code):
        raise ValueError("バーコードは半角数字13桁で入力してください")
    if code not in FOODS:
        raise ValueError("未登録の食品です。catalog で番号を確認してください")
    return FOODS[code]


def validate(day: str) -> None:
    try:
        if date.fromisoformat(day).isoformat() == day:
            return
    except ValueError:
        pass
    raise ValueError("日付は YYYY-MM-DD 形式で指定してください")


def initialize(db):
    db.execute("""CREATE TABLE IF NOT EXISTS meals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        day TEXT NOT NULL, name TEXT NOT NULL,
        kcal INTEGER NOT NULL CHECK(kcal >= 0),
        servings INTEGER NOT NULL CHECK(servings BETWEEN 1 AND 99)
    ) STRICT""")


def record(db, day, code, servings):
    validate(day)
    name, kcal = lookup(code)
    if type(servings) is not int or not 1 <= servings <= 99:
        raise ValueError("食数は1〜99の整数で入力してください")
    with db:
        return db.execute(
            "INSERT INTO meals(day,name,kcal,servings) VALUES(?,?,?,?)",
            (day, name, kcal, servings),
        ).lastrowid


def summary(db, day):
    validate(day)
    rows = db.execute(
        "SELECT id,name,kcal,servings FROM meals WHERE day=? ORDER BY id", (day,)
    ).fetchall()
    return rows, sum(kcal * n for _, _, kcal, n in rows)


def undo(db, day, key):
    validate(day)
    with db:
        if not db.execute(
            "DELETE FROM meals WHERE day=? AND id=?", (day, key)
        ).rowcount:
            raise ValueError("指定日の記録が見つかりません")


def run(db, args):
    if args.action == "add":
        key = record(db, args.day, args.code, args.servings)
        print(f"登録しました #{key}")
    elif args.action == "remove":
        undo(db, args.day, args.id)
        print(f"削除しました #{args.id}")
    else:
        rows, total = summary(db, args.day)
        print(f"{args.day}  |  {len(rows)} 件")
        for key, name, kcal, n in rows:
            print(f"#{key}  {name}  {kcal} × {n} = {kcal * n} kcal")
        print(f"合計  {total} kcal")


def main(argv=None):
    parser = argparse.ArgumentParser(description="食事記録と日別集計")
    parser.add_argument("--db", default=Path.home() / ".meals.sqlite3", help="保存先")
    commands = parser.add_subparsers(required=True, dest="action")
    commands.add_parser("catalog", help="サンプル食品一覧")
    add = commands.add_parser("add", help="食事を記録")
    show = commands.add_parser("show", help="明細と合計を表示")
    remove = commands.add_parser("remove", help="記録を取り消す")
    for command in (add, show, remove):
        command.add_argument("day", metavar="YYYY-MM-DD")
    add.add_argument("code", help="バーコード")
    add.add_argument("servings", type=int, nargs="?", default=1)
    remove.add_argument("id", type=int)
    args = parser.parse_args(argv)
    if args.action == "catalog":
        for code, (name, kcal) in FOODS.items():
            print(f"{code}  {name}  {kcal} kcal")
        return 0
    try:
        with closing(sqlite3.connect(args.db)) as db:
            db.execute("PRAGMA trusted_schema=OFF")
            initialize(db)
            run(db, args)
        return 0
    except ValueError as error:
        print(error, file=sys.stderr)
    except sqlite3.Error, OverflowError:
        print("記録を処理できません。保存先と入力値を確認してください", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
