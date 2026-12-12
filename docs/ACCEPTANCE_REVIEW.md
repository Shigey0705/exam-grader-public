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
2. 承認済み差分・SHA・必要CIを確認して明示承認後にSquash merge。2026-12-12以降はマージを起点として統合監査を自動実行し、個別起動承認は不要。foundationの5分制限、offline-browserの10分制限、読み取り権限・ログ削除を維持。PRのCI未実行は従来どおり個別に承認された例外が必要。失敗・skip・不一致時は停止。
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


## 2026-12-12 PR #16後の統合監査と次の受入
[run 48814149125](https://github.com/Shigey0705/exam-grader-public/actions/runs/48814149125) 対象 a3e63476e7c2ca7c90adcb335057fb62cef41ddc、所有者の初回手動実行、両ジョブ全ステップsuccess。259/259単体、185/185上流資産、固定候補9種、pdf-lib 53/53、JSZip非縮小19/19、圧縮15/15・目印14/14、HTML SHA-256 da1b719a85d47c3859e9a63425234d9605517911e873c6c8c4062c2eca3ef5c7、PDF/ブラウザ、追加拒否3件・複合座標取込、120人負荷およびPR #15の独立qpdf JSON構造検査、削除成功。Artifacts/Releases 0。詳細ログは規定どおり削除されたため個別実行時間・メモリ値は未取得。checkout Node20廃止警告あり。全R OPEN、LOCKED。

- R1: 元afmのMIT全文を著作者公開ページの条項と固定READMEの年・著作者表記から補完。既存監査で補足フォント通知の実HTML内存在・SHA-256棚卸しを追加（新規監査機構ではない）。[Unicodeマッピングディレクトリ](https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/)は[Unicode Terms of Use](https://www.unicode.org/copyright.html)を適用と明示し、一般データにUnicode License v3が適用される旨を確認。ただしCP1252のMicrosoft由来データについて個別権利の適用・原文保持の独立判断は未完了。Liberation 1.07.4のSFD対応ソース実物、PDF.js外部ソース、JSZip縮小再現、圧縮原本の再生成比較も未完了。通知変更によりHTMLハッシュが変化する。
- R2: 120件の独立qpdf JSON検査の実PDF統合実行成功。検出範囲に限る証拠であり未知の危険要素や独立レビューを省略しない。
- R3: 固定9候補名（standard-fonts, upng, pako 3版, tslib, lie, immediate, setimmediate）とpdf-libを公開アドバイザリ検索で追加調査。今回の検索範囲でそれら固定版への新たな確定該当GHSAは特定できなかったが、網羅的DB照合ではない。[pdf-lib issue #1773](https://github.com/Hopding/pdf-lib/issues/1773)に文字列処理のReDoS報告がある。[GHSA-vrqm-gvq7-rrwh](https://github.com/advisories/GHSA-vrqm-gvq7-rrwh)は別パッケージ@pdfme/pdf-libのFlateDecodeメモリ枯渇報告で、当該固定pdf-libへの同一性は未確認。入力容量制限だけでは解凍後の上限を保証しない。PDF.js・pdf-lib両方の解析時間/メモリ上限、最悪時の取消・停止の実証は残る。実アプリコード変更なし。
- R4: 既存app-browserに、CropBox非ゼロ・Rotate 90・UserUnit 2の実採点PDF出力、およびCIのNoto CJKでChromeが生成する架空日本語2ページPDFの採点出力を追加。既存アプリの範囲外画素・得点照合を維持し、qpdf --check、Popplerの埋込フォント・Unicode文字抽出を検査する。ICCの正常出力、独立画素照合の複合座標拡張は残る。これらの新規テストは未実行であり、失敗時は停止。フォントファイルやPDF/HTML生成物をコミットしない。
- R5/R6: 前節のローカル限定実機手順を維持。実機と学校規定は所有者・学校管理者が確認するまで未検証。独立レビューと全R承認は別途必要。追加PRを管理機構のためだけに作成しない。
今回の修正は既存テスト・通知・監査の限定拡張のみ。置換アンカーを確認したが、Node構文・単体・ブラウザ・実ビルドは未実行。main直接変更、Actions起動、ロック解除、正式配布、実生徒データ、有料登録、Codexなし。


## 2026-12-12 PR #17統合監査失敗の限定調査
[run 48815555889](https://github.com/Shigey0705/exam-grader-public/actions/runs/48815555889)、main 77e99632955bd046223ea73637d8185f253b0883、初回所有者手動実行。foundation、固定依存取得、ビルド/通知棚卸しは成功、HTML SHA-256 006f5a10f3965029651e0d7afced313bd410f7117ee8a27a1706563eb11cb4fb。PDF/browser回帰の3コマンドを含む工程が終了コード1、120人負荷/独立PDF検査はskipped、削除成功。個別コマンド・例外は既存のログ抑制と削除により確定不能。前回成功との差分はapp-browserの複合座標/埋込日本語追加が主な候補。根本原因確定とは扱わない。
- ローカルのChromium、Noto Sans CJK JP、Poppler、pypdfで同じ架空HTMLから生成したPDFは2ページ、両ページ199.92×160.080002 pt、物理×2抽出、Type3埋込Unicode対応フォント確認。アプリの禁止キー/名前リストに照らした到達可能オブジェクトの静的照合も該当なし。CIのChrome/版・全オブジェクト検査・アプリ採点出力とは同一でなく、CI再現成功を意味しない。
- app-browser: import/templateの成功表示を先に待つと古い成功表示を拾えるため、操作完了後に期待表示を再確認。複合/日本語等の形状照合は成功/失敗いずれも終端として待ち、失敗を明示assert。テストの要求・日本語/複合座標の実出力・qpdf/Poppler検査・範囲外画素検査は削除しない。アプリ本体は未変更。
- manual-validation: 固定の3スイート名・終了コード・APPの最後の固定チェックポイントのみ出力。allowlist完全一致grepとtailのみ。生ログ、例外本文、ファイル内容、スクリーンショット、PDF/HTML、秘密、実データを出力しない。失敗コードを保持、後続試験を実行しない、既存always削除を維持。手動/所有者/main/初回/読取専用/無料/5・10分制限は維持。正式配布用workflowは未変更。
今回の修正はテストの競合と診断不足への限定対応。複合座標または日本語の実出力問題の根治を保証しない。新規CI・アプリ全体は未実行。全R OPEN、LOCKED。追加課金、Codex、Actions起動、自動再試行、正式配布、実生徒データなし。


## 2026-12-12 PR #18後のqpdf失敗の切り分け
[run 48818222488](https://github.com/Shigey0705/exam-grader-public/actions/runs/48818222488) main 859e412e72bfe99be20da1c74db4c0b1944a8273、PDF PASS、APP FAIL exit=1、最終固定地点 COMPOSITE QPDF。採点済みPDFダウンロード・ヘッダー確認まで成功。qpdf自体の終了値/警告は未取得。120人検査skip、削除成功。
- [qpdf CLI仕様](https://qpdf.readthedocs.io/en/stable/cli.html)ではcheckはエラー2、警告3、成功0。Node終了値1だけではqpdfの警告・構造異常・起動失敗を区別できない。元fixtureを手元で同じコードから生成、pypdf strict読込とPoppler pdfinfoで2ページ・CropBox [1,1,199,159]・回転90・UserUnit 2 (pypdf)・PDF1.7を確認。元PDFのqpdf適合や採点後PDFの構造適合を証明するものではない。ローカルqpdf/固定npm依存未取得（外部名前解決不可）につき再現不能。根本原因は未確定、実アプリの推測修正は行わない。
- 既存回帰に、元PDFのqpdf検査、検査用一時ファイルへダウンロード済みバイトをそのまま保存・再読込照合、出力の厳密なqpdf --check、qpdf JSON v2と既存独立構造検査の追加を行う。警告もエラーとして拒否、変換/修復/再試行なし、元データ不変更。固定の工程・分類のみ直近3件を許可ログに表示。stderrやPDF/JSON、生ログは出力しない。一時ファイルはfinally削除。既存アプリ/公開管理/ライセンス/全テストの要件維持。
- 新規ヘルパーとモック単体14件はローカルNodeで成功。ブラウザ本体はV8でimport除外・asyncラップの構文確認のみ。実qpdf・統合CI未実施。R1〜R6 OPEN、LOCKED。次回失敗時は固定分類から調査し停止。


## PR #19統合監査とR1〜R4の一括処理
- [監査48883567273](https://github.com/Shigey0705/exam-grader-public/actions/runs/48883567273) 対象 c7df75bdee2121923304b1b3c28813be77c5daec、初回手動起動、全ステップ成功。273/273単体、185/185資産、圧縮15/15・通知目印14/14、pdf-lib 53/53、JSZip 19/19、PDF/APP/DEMO、複合座標・埋込日本語、120人負荷と独立PDF構造検査、削除成功。HTML SHA-256 006f5a10f3965029651e0d7afced313bd410f7117ee8a27a1706563eb11cb4fb。Artifacts/Releases 0。前回qpdf異常は再現せず原因未確定。
- R1: 固定上流41a6440267de5456042c7bcbac5ec65065e2ef69のMustRead.html全文が現行通知の取得テキストに完全一致、AFM14件のComment CopyrightとNotice計28行がCRLF→LF正規化後に一致。配布バイト完全性の証明ではない。[Debianソース一覧](https://packages.debian.org/ja/source/bullseye/fonts-liberation) の1.07.4 orig.tar.gzのMD5は29e1482c6e568503138f7420597e635d。署名済dsc・強いハッシュ・実tarball未取得、MD5を信頼根にしない。CP1252個別条件、対応ソース、JSZip縮小再現性、PDF.js外部6ソース、独立レビューは残る。
- R2: 既存独立qpdf JSON検査を維持。ICC拒否を独立検査の禁止キー・名前および既存自己テスト生成にも追加。全ストリーム本文を検査するわけではない。
- R3: [GHSA-vrqm-gvq7-rrwh](https://github.com/advisories/GHSA-vrqm-gvq7-rrwh) は別パッケージ@pdfme/pdf-libの報告。固定 [pdf-lib v1.17.1 DecodeStream.ts](https://github.com/Hopding/pdf-lib/blob/v1.17.1/src/core/streams/DecodeStream.ts) (blob 62dda11ceb9bf243e8401ebfa4bfb54716def826) に上限なしのバッファ拡張を確認。PDFObjectStreamParser/ByteStreamはオブジェクトストリームを展開し、現行openPdfはPDFDocument.load後にrejectActivePdfを呼ぶ。100MiB入力上限と後段画像寸法検査だけでは展開上限を保証しない。実攻撃fixtureは生成・実行せず、当該版へのCVE適用を断定しない。依存置換・隔離等は別設計と承認が必要。[issue #1773](https://github.com/Hopding/pdf-lib/issues/1773) は未トリアージ、到達性未確定。
- R4: 固定 [ICC実装](https://github.com/mozilla/pdf.js/blob/0a4153349dc473ba950fc17941c5ca7eda43c1de/src/core/icc_colorspace.js) はuseWasm/wasmUrl依存、colorspace_utils.jsは代替色空間へフォールバック可能。現行useWasm:false・通信禁止でICC色忠実性を保証できないため、解析済みPDF辞書/配列内のICCBased名・OutputIntentsキーを共通検査で明示拒否し独立構造検査も同様に拒否。PDF/A等も拒否し得る。ICCマーカー付き架空PDF2件で拒否と既存答案維持を検査、実ICC色変換や有効プロファイルの再現試験ではない。ユーザーガイド記載。
- V8構文確認（ブラウザ試験はimport除外・asyncラップ）と共通拒否関数モック6件は成功。実pdf-lib、ブラウザ、Python自己テスト、統合CI未実行。全R OPEN、LOCKED、固定依存・workflow不変。実機は保留。取得済みHTMLはSHA-256未確認。更新版生成はマージと新規監査の承認・成功後のみ。公開、Codex、課金なし。


## 自動統合監査への移行（2026-12-12）
- ユーザー承認に基づき、統合監査の個別起動承認・手動Run workflowを廃止する。承認済み差分とHead SHAに対するSquash mergeの明示承認は従来どおり必要。GitHubの [pull_request closed/merged](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#running-your-pull_request-workflow-when-a-pull-request-merges) を使用し、pull_request_targetやpush、workflow_dispatchは使用しない。
- 対象はこの公開リポジトリの同一repo PR、mainへのmerged=true、actor/triggering_actor/merged_byが所有者、初回試行のみ。checkoutをイベントのmerge_commit_shaに固定し、GITHUB_SHA、実HEAD、単一親とbase.sha、LOCKEDを検査する。条件不一致はskipまたは失敗であり合格ではない。GitHubイベントはチャット上の承認を証明せず、単一コミットのrebaseとsquashを完全には区別できないため、所有者の明示承認・Squash merge限定運用は必須。リポジトリのmerge方式設定は変更しない。
- 既存の無料標準ランナー、contents:read、固定checkout、認証永続化なし、5/10分上限、全既存テストとalways削除、正式版生成拒否は維持。自動マージや再試行、成果物公開、書き込み権限は導入しない。失敗・skip・不一致なら後続工程停止、次の無関係なマージを行わない運用。管理者による手動操作や別マージを技術的に全面阻止するものではない。
- ローカルPyYAML BaseLoaderで構文・既存検査コマンドの同一性、bash -nで8ブロック、条件のモデル14件、実Git一時repo上でSHA/親/ロック条件7件（ロック関数は模擬）、新規ワークフロー固定ハッシュ/改変検知Node単体22件を確認。GitHub式の実評価や実Actionsは未実施。正式配布用の手動模擬workflowと過去の手動実行用模擬証拠は変更しない。今回のPRのマージ後に新しい自動監査を初めて実証する。PR #20のICC変更も同時に検査する。全R OPEN、LOCKED。

## 自動統合監査48904121837とR1/R3の追加対策
- [監査](https://github.com/Shigey0705/exam-grader-public/actions/runs/48904121837) はpull_request初回、全ジョブ・全ステップ成功。API head_shaはPR Head b51391901611d2e85fdb56989d25e0eaaa1bb56dだが両ジョブのmerge_commit_sha/checkout/親/LOCKED検査成功とログから実対象main 0b7b484527e4baa5d3f000bda436b29a27e854dbを確認。ICC拒否回帰、120人負荷、独立PDF検査、削除成功、Artifacts 0。HTML SHA-256 14e021e1beb8e646eec7d7f618b5f712de094fd877c15360a8e8dd54bfe76b5a。R1要約の185/185、圧縮15/15/15、通知目印14、pdf-lib候補53/53、JSZip19/19を再確認。全R OPEN。
- R3: [pdf-lib #1777](https://github.com/Hopding/pdf-lib/issues/1777) は1.17.1のDecodeStreamについて報告（独立再現なし）。固定タグのcore/index.ts、decode.ts、各5デコーダとDecodeStream.tsを確認。固定ライブラリのバイトや依存版は変更せず、アプリ側でdecodePDFRawStreamの5種の小サンプルから同じensureBuffer所有プロトタイプを確認し、初期化時に小規模正常/拒否試験を実施。不一致なら読込・出力を開始しない。64MiB/ストリーム・128MiB/loadの新規割当累計を事前チェックする暫定保守上限を採用。入力（復元共通）、元PDF出力時、採点済PDF再検査の3つのload呼び出しをラップし、解析側が例外を回復しても拒否を維持する。同時loadを拒否、finallyで予算を解除。実行時の固定依存内部ABIに依存するため、依存更新時には再検証が必須。ブラウザ全体のメモリ、PDF.js、別の展開処理、CPU時間、取消、全ての攻撃を保証しない。正当な大容量入力の拒否もあり得る。実攻撃データは使わない。V8モック8件と変更JSの構文確認のみ実施、実固定依存ABI/ブラウザ/全CIは新規マージ後の自動統合監査で確認する。R3 OPEN。
- R1: CP1252原典・Unicodeのディレクトリ利用条件を再確認。1.07.4ソースアーカイブの別ミラー候補を確認したが署名・強いハッシュ・対応ソース未取得、独立レビューが必要。詳細はR1_FONT_DATA.md。正式配布ロック・workflow・固定依存・全R条件不変、実機保留。
