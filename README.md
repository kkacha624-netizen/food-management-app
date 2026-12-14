# 食事ログ | Food Management App

包装のバーコード番号と食数を入力し、その日の食事と合計 kcal を確認する Python 製 CLI です。毎回食品名や熱量を打ち直す手間を減らします。端末内で動作し、アカウントや API キーは不要です。

**試作版** · 架空の食品3品を収録。実商品の検索やカメラ読み取りには未対応です。

## 1分で試す

Python 3.14 と SQLite 3.37 以上が使える環境でリポジトリ直下から実行します。初回は新しいデモ用ファイル名を指定してください。

```sh
python -m src.food_api catalog
python -m src.food_api --db demo.sqlite3 add 2026-12-14 0000000000017 2
python -m src.food_api --db demo.sqlite3 add 2026-12-14 0000000000024
python -m src.food_api --db demo.sqlite3 show 2026-12-14
```

```text
2026-12-14  |  2 件
#1  おにぎり  180 × 2 = 360 kcal
#2  ヨーグルト  90 × 1 = 90 kcal
合計  450 kcal
```

取り消すには `python -m src.food_api --db demo.sqlite3 remove 2026-12-14 1` を実行します。もう一度表示するとヨーグルトの 90 kcal が残ります。削除は元に戻せません。

## 実装を読む

1. [受け入れ条件](SPEC.md) で、同じ食品の再登録や日付の境界を定義しました。
2. [Leanのモデル](formal/Meals.lean) で、別日の食事が当日の合計に影響しないことなどを証明しました。
3. [テスト](tests/test_food_api.py) で100通りの合計を [Python実装](src/food_api.py) と照合します。[設計判断と検証の限界](ARCHITECTURE.md) も記載しています。

## 開発環境

```sh
python -m venv .venv
# PowerShell では .\.venv\Scripts\Activate.ps1
# macOS / Linux では source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m pytest -q
python -m ruff check src tests
python -m ruff format --check src tests
```

Lean の再検証には elan を導入し、リポジトリ直下で `lean -DwarningAsError=true --run formal/Meals.lean` を実行します。[CI](.github/workflows/check.yml) が出力と保存済みの期待値を比較します。

## データの扱い

保存先の既定値はホームディレクトリの `.meals.sqlite3` です。データは平文で保存されます。自分だけがアクセスできる場所を選び、他人から受け取ったDBや共有フォルダは避けてください。サンプル値を栄養管理の判断には使えません。

仕様整理・実装・検証・文書作成に Codex を使用しています。
