# R1〜R6 一括受入レビュー（全OPEN）
2026-12-11。基準main 3c949c279412189aaeeca90a351d3c18961d1ec6。既存の禁止事項・承認条件は変更しない。
直近の成功実行 [48792508409](https://github.com/Shigey0705/exam-grader-public/actions/runs/48792508409) はPR #11までのソース4aa79293b5be910200f5e2c81127f6da502e2496。PR #12は文書のみ。245単体・185資産・pdf-lib 53・JSZip 19・120人負荷の成功はその対象SHAの証拠であり、新規PRのテスト成功を意味しない。

| Gate | 既存検証の範囲（コードと成功済みrun） | 残る証拠・判断 |
|---|---|---|
| R1 | 固定npm、上流資産185、候補9、pdf-lib 53、JSZip非縮小19、原文取得、同一HTMLハッシュ | 圧縮15件のリテラル照合はrun 48799648823で確認済み（全体は中断）。AFM原本変換・通知保持、Win1252許諾、PDF.js外部6ソース、JSZip縮小版再現性、Liberation対応ソース・完全通知、独立レビュー |
| R2 | src/pdf-export.jsの保守的構造検査・PDF.jsによる検査。validation-browser.mjsのJavaScript/Launch/添付/フォーム/外部ストリーム拒否、app-browser.mjsのリンクを含むfixture。verify-a4.pyのqpdf --check、pdfinfo -js、Popplerによる120人の位置/画素/得点照合 | 出力の独立した全オブジェクト構造検査（JS以外のアクション・注釈・添付・フォーム含む）、境界ケースの検証。qpdf --checkのみでは危険要素なしを証明しない |
| R3 | pdf-spike-browser.mjsのCSP接続・スクリプト拒否、HTTP 0、validation-browser.mjsの暗号化/破損終端/巨大画像・ページ/外部参照拒否、src/pdf-input.jsの固定上限、バックアップ・名簿の構造検査 | 依存の脆弱性評価、悪意ある圧縮/解析時間・メモリ限界、取消の最悪ケース・ブラウザ差、追加回帰。完全な安全性は未証明 |
| R4 | 非埋込日本語CID・CMap、物理の文字抽出と画素保持、JPEGラスタ、座標・回転・補正、JPX/JBIG2拒否の既存fixture | 埋込日本語フォント、ICCと特殊画像の対応または明示拒否、CropBox/UserUnit等の組合せの実出力確認 |
| R5 | Ubuntu headless Chromeで2480×3508の架空120人・360得点、1280×800画面。処理時間/heapサンプルはスクリプト内記録、公開ログでは数値未取得 | 学校WindowsのEdge/Chrome・iPad/iPhone実機、タッチ・ファイル保存・性能。未承認HTMLを公開せず取得する承認済み経路が必要 |
| R6 | 120件CSV・PDF本人/得点/赤描画/範囲外画素・ZIP CRCの独立検査、JSON復元と内蔵デモZIP復元、得点履歴/名簿照合の既存実装 | 実機保存先・学校規定・アクセス制御・手動バックアップ/復元・誤対応防止の運用確認。平文ZIP/JSONであり暗号化・自動保存はない |

## 承認回数の削減
1. 独立して実施できる静的調査、修正案、ローカル架空テスト、文書レビューを可能な限りまとめる。変更は承認済みSPECの範囲内。複雑なL3差分は小PRを用い、複数PRの承認はまとめて依頼できる。失敗・不一致の処理は既存の停止規則に従う。
2. 承認済み差分・SHA・必要CIを確認して明示承認後にSquash merge。統合監査は別途承認された手動起動のみ、可能な限り1回に集約。foundationの5分制限、offline-browserの10分制限（PR #14で承認済み変更案）、読み取り権限・ログ削除を維持。CI未実行は個別に承認された例外が必要。
3. 独立レビューと架空データの実機検証をまとめて実施し、各Rの証拠を示して明示承認。全R承認後も公開実装・ロック解除・正式配布は別途必要な承認を省略しない。

## 実機レビュー（今は実行不可）
学校の許可済み端末と承認済み取得方法で架空HTMLを使用。Windowsを必須、iPad/iPhoneは確認結果により対応範囲を確定。端末/OS/ブラウザ版、file://起動、外部通信0、名簿本人確認、採点・取消、120人の待ち時間/操作性、PDF/CSV/ZIP出力、再起動復元、学校許可済み保存先の確認を記録。実データを使わない。確認できなければOPENを維持する。

全RはOPEN。公開LOCKED。実機レビュー・独立レビュー・統合再実行は未実施。

## PR #14 統合監査の中断と対策
[run 48799648823](https://github.com/Shigey0705/exam-grader-public/actions/runs/48799648823) は対象 63c1526fe92c60bb29bb673cb8a3195bc4093d45、所有者の初回手動起動。259/259単体、圧縮15/15リテラル・14/14著作権目印、185/185資産、53/53 pdf-lib候補、19/19 JSZip非縮小モジュール、HTML SHA-256一致を確認。offline-browserはcancelled、PDF・ブラウザ回帰は中断、120人負荷と独立PDF検査はskipped、削除はsuccess。依存取得39.5 MBに4分8秒かかり、5分上限に達したことが主因と判断する（ログは取消を報告、明示のタイムアウト理由は未取得）。ユーザー承認に基づき当該ジョブのみ10分へ延長する。foundationと公開拒否の模擬検証は5分のまま。起動条件、標準無料ランナー、権限、依存、各テスト・削除処理は変更しない。自動再試行禁止。新規統合監査は別承認・初回手動起動。全RはOPEN、LOCKED。

## PR #14 統合監査の成功と残課題
[run 48801476938](https://github.com/Shigey0705/exam-grader-public/actions/runs/48801476938) は対象 021de721a6a3aa9932b18def2553112f5dc6c0c2、所有者の初回手動起動、全ジョブ/全ステップsuccess。259/259、上流185/185、候補9種固定ハッシュ、pdf-lib 53/53、JSZip 19/19正規化一致、圧縮15/15・Notice目印14/14、HTML SHA-256 3d9e92a799c388dc10e707f471ebef0d92f7be7c89f95b1cfa4d9e553d9d7eb1、PDF/ブラウザ回帰、120人負荷、既存独立PDF検査、削除に合格。Artifacts/Releases 0、読み取り権限。Node20 checkout廃止警告あり。全R承認とは異なる。

## PR #15 独立PDF構造検査（R2）
qpdf JSON v2仕様 https://qpdf.readthedocs.io/en/stable/json.html に基づき、verify-a4.pyの既存Poppler、qpdf --check、pdfinfo -jsに加え、120人の架空出力にqpdf --json=2 --json-key=qpdf --json-stream-data=noneを使用する。pdf_structure.pyは全列挙オブジェクト・トレーラ・ストリーム辞書を独立検査し、既知アクション、添付、フォーム、非空注釈、暗号化、外部ストリーム、JPX/JBIG2等を保守的に拒否。直接の空注釈のみ許容。未知の構造、重複JSONキー、ルート不正、個数/深さ/バイト上限も拒否。PDFの全ての潜在的危険性を証明するものではない。ストリーム本文を検査しない。実行時アプリコード・HTML・依存・workflow不変。Python 3.13.5で架空JSON自己テスト64件を実行し合格。qpdfがローカルにないため実PDFとの統合検証は未実施。次回の承認済み統合監査で確認する。自己テストはverify-a4.py開始時に実行する。

## 次の一括受入
- R1: 実圧縮データの存在と目印は実証済み。Adobe/Unicode通知の完全な保持とWin1252許諾、Liberation対応ソース、PDF.js外部6ソース、JSZip縮小版再現性、独立レビューは未完了。
- R3: 依存脆弱性の公開情報照合と負荷/取消の追加検証、R4: 埋込日本語・ICC・複合座標の実PDF検証を残す。未検証は合格扱いしない。
- R5/R6: 学校規定で許されたWindows PCで固定依存・ハッシュを確認したローカルpreview生成を候補とする。公開GitHub成果物、実生徒データ、有料手段は使わない。学校PCがNode等を許可しなければ実機検証は保留。実機取得・操作・保存先と独立レビューをまとめて承認判断する。まだ実機用HTMLは生成・配布していない。
全R OPEN、LOCKED。今回Actionsの起動・自動再試行なし。


## 2026-12-12 一括受入準備（基準 362b38d3e848210fa2e513297c6b8567600047a7）
- R1: 既存台帳の固定上流14 AFMのComment Copyright/Noticeを照合し、MustRead.html原文の転記、Unicode 2マッピングの著作権/許諾通知、Win1252出所を licenses/standard-fonts-data-notices.txt に収録。spike/previewの既存通知欄へ追加。上流での変換を明記。HTMLハッシュは変化する。原文のバイト完全性・元MIT全文・Win1252個別許諾・Liberation対応ソース実物・実圧縮原本再生成比較・PDF.js外部6ソース・JSZip縮小再現性・独立レビューは未完了。
- R2: PR #15のverify-a4.pyによる全120出力の独立qpdf JSON検査は次回の承認済み統合監査で確認する。実PDF未実行。
- R3: 公開アドバイザリの限定照合。pdfjs-dist 6.5.438は[CVE-2024-4367](https://github.com/advisories/GHSA-wgrm-67xf-hhpq)（修正4.2.67）と[CVE-2026-16633](https://github.com/advisories/GHSA-hq66-cqwq-w95j)（対象5.6.83以上6.2.108未満）の対象外。JSZip 3.10.1は[CVE-2021-23413](https://github.com/advisories/GHSA-jg8v-48h5-wgxg)（3系修正3.7.0）と[CVE-2022-48285](https://github.com/advisories/GHSA-36fh-84j7-cv5h)（修正3.8.0）の対象外。全依存関係、候補9件、内包未分類コードの評価は未完了。悪意ある圧縮・取消・メモリ時間限界も残る。isEvalSupported/enableScriptingはfalse、CSPはconnect-src noneの既存構成を維持。
- R3/R4: 非PDF、241小ページ、大きなUserUnitの拒否を既存の答案維持確認ループに追加。CropBox/Rotate/UserUnitの複合座標の正常取込試験を追加。新規ブラウザ試験は未実行。複合座標の実出力・埋込日本語・ICCは未検証。アプリ本体の入力上限・採点ロジック・workflowは変更しない。
- R5/R6: 下記ローカル取得と実機手順を提案。学校許可・取得方法の別途承認後に実施する。独立レビュー未実施。
- この変更では固定原典の取得済みBlob識別子と置換アンカーを確認した。Node 22.16.0のローカル環境はあるが外部GitHub通信不可、qpdfなし。単体、実ビルド、ブラウザ、Actionsは未実行。全R OPEN、LOCKED。正式配布・実データ・Codex・有料登録・Actions起動なし。

### R5/R6 実機確認の一括手順（実施前に学校許可と取得経路の承認が必要）
1. 学校許可済みのWindows環境（Node 22以上、npm、bash/tar）で承認済みmain SHAのソースを取得。ネットと依存取得は許可済みの準備環境に限定。環境不足なら無断導入せず停止。
2. リポジトリルートで `root=$(mktemp -d)`、`bash scripts/prepare-pdf-spike.sh "$root"`、`node scripts/license-candidates.mjs "$root"`、`node scripts/pdf-spike-build.mjs "$root" preview`、`node scripts/audit-bundle.mjs "$root"` を順に実行（成功時のみ次へ）。`sha256sum dist/index.html` を同じSHAの承認済み統合監査と照合。不一致・失敗は停止し自動再試行しない。ローカル限定の一時preview生成・使用は別途承認。公開Artifacts、Releases、Pages、クラウド、メールへ未承認HTMLを保存しない。
3. ネット切断後、学校許可済みEdge/Chromeでfile://から開いて内蔵架空デモを操作。OS/ブラウザ版、本人確認の一致・不一致・欠席、位置補正、採点・取消、PDF/CSV/ZIP出力、再起動JSON/ZIP復元、保存先を確認。120人負荷は既存架空fixtureで別途測定。iPad/iPhoneは学校許可済み非公開ローカル移送経路が確認できる場合のみタッチ、保存、復元を確認。未実施は合格扱いしない。
4. 学校管理者に保存先・アクセス制限・同期禁止/許可・規定を確認。平文JSON/ZIPで暗号化と自動保存なし。名簿と答案の手動照合を必須とする。検証終了後、生成物・一時依存・架空出力を規定に従い削除。実データ不使用。独立レビューとユーザーの各R明示承認まで全R OPEN。
