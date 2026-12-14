# ひとさら | バーコードで食事記録

スマホのカメラで食品を読み取り、包装の表示と食べた重量を確認して記録します。日付ごとにエネルギー、たんぱく質、食物繊維、食塩相当量、脂質、炭水化物を集計します。

<img src="mobile-preview.png" width="320" alt="Nutellaを15 g登録して成人の基準と比較したテスト画面">

## スマホ版を試す

1. PCではリポジトリ直下で `python -m http.server 8000 --bind 127.0.0.1 --directory web` を実行し、[localhost](http://localhost:8000/) を開きます。
2. スマホでは `web/` の中身だけを信頼できる専用のHTTPSサイトで配信し、そのURLをブラウザで開きます。共有ネットワークのHTTPではカメラを使えません。ホーム画面に追加できます。公開済みのサービスやストア配布版はありません。
3. 日付と「比較する基準」を選びます。比較区分は再読み込みでリセットされます。
4. バーコードを読み取るか、例として `3017620422003` を検索します。100 g 当たりの登録値を包装で確認し、食べた量に15を入力して記録します。未登録品は手入力できます。

食品は [Open Food Facts](https://world.openfoodfacts.org/)（[ODbL](https://opendatacommons.org/licenses/odbl/1-0/)）から取得します。共同編集データのため、未登録・誤記・欠損があります。テスト時の Nutella は539 kcal/100 g、15 g で80.85 kcalでした。容量表示を自動識別できない場合があります。100 mL 当たりの値は登録しないでください。

## 比較の読み方

[厚生労働省の告示](https://www.mhlw.go.jp/web/t_doc?dataId=78ab4652) 別表第二・第六・第三十四から、[2025年版](https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/kenkou/eiyou/syokuji_kijyun.html)の成人男女各5区分を使用します。たんぱく質は推奨量以上、食物繊維は目標量以上、食塩相当量は目標値未満かを表示します。他の3項目は合計のみです。健康な成人向けの日別比較であり、習慣的な摂取状況や健康状態を判定する機能はありません。妊娠・授乳中や療養中には適用できません。

## 仕様と検証

[受け入れ条件](SPEC.md) → [Lean](formal/Nutrition.lean) → [照合テスト](tests/nutrition.test.mjs) → [実装](web/domain.mjs) の順に追えます。Leanでは判定・比例換算・合算・欠損の4つの同値性を証明し、境界を含む76例と集計3例を検査します。有限例との一致はJavaScript全体の証明ではありません。

- Node.js 24 で `node --test tests/nutrition.test.mjs` を実行します。環境変数 `LIVE_OFF=1` で実APIも照会します。CIは外部の食品データ更新に左右されないよう保存値を使います。
- elan 導入後に `lean -DwarningAsError=true --run formal/Nutrition.lean` で照合値を再生成できます。
- Edge と Python 版 Playwright があれば `python tests/mobile_smoke.py` で仮想カメラと実APIを使った統合テストを実行できます。スマホ実機の検証は別途必要です。

## 付録・独立したCLI版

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
