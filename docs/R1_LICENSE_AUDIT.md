# R1 ライセンス監査・証拠台帳（2026-12-11、OPEN）

基準: main a89e3d12a71d04c12d0d96d510c539e165c8ae34。公開ロック、全R1〜R6、正式版生成拒否、実生徒データ禁止を維持する。監査結果は法的意見・正式配布承認ではない。

## 上流から今回取得した証拠
| 対象 | タグ・ファイル | Git Blob SHA-1 |
|---|---|---|
| PDF.js | [v6.5.438 LICENSE](https://github.com/mozilla/pdf.js/blob/v6.5.438/LICENSE) | f433b1a53f5b830a205fd2df78e2b34974656c7b |
| pdf-lib | [v1.17.1 LICENSE.md](https://github.com/Hopding/pdf-lib/blob/v1.17.1/LICENSE.md) | 7a237e68e37abe7ac934c4e89f49e1a94f161f33 |
| JSZip | [v3.10.1 LICENSE.markdown](https://github.com/Stuk/jszip/blob/v3.10.1/LICENSE.markdown) | f8250b37a61862ea61ea9a93d5d423cad395a364 |
| pdf-lib | [v1.17.1 yarn.lock](https://github.com/Hopding/pdf-lib/blob/v1.17.1/yarn.lock) | 520d474b0be7106fb7f678e4d1d5b74faf4bc5d4 |
| JSZip | [v3.10.1 package-lock.json](https://github.com/Stuk/jszip/blob/v3.10.1/package-lock.json) | c275b7f474aa49be87176ba23c97870f55ec039c |
| JSZip | [v3.10.1 dist/jszip.min.js](https://github.com/Stuk/jszip/blob/v3.10.1/dist/jszip.min.js) | ff4cfd5e8fdc49176c2d1d409afa897f40be01f4 |

PDF.js追加通知7件（qcms 2、Brotli 1、JBIG2 2、OpenJPEG 2）について、licenses/pdfjs-external-notices.txt に記録したSHAと上流タグから取得したSHAが一致し、上流本文（前後空白を除く）が収録済みであることを確認。各ファイルの参照とSHAは同通知に記載。pdf-libの候補5件、JSZipの候補4件について、既存の9固定値と上流lockfileが一致した。タグ参照・SHA-1は出所の補助証拠であり、実際の全バンドルの証明や強い独立信頼根ではない。npm tarball原物との再照合は今回未実行。

## PR #7：同梱資産監査の強化
- audit-inventory.mjs: previewの4バンドルおよび取得済みPDF.jsパッケージの所定拡張子の全CMap・標準フォントを、集合と実バイト・SHA-256の両方で照合。空・不正base64・余分な項目・欠落・非通常資産を拒否する。これは抽出済みパッケージを基準にした完全照合であり、パッケージ自体の全ライセンス証明ではない。
- audit-bundle.mjs: 上記検査を既存のpreview監査に接続。資産ごとの通知カテゴリの存在と空でない通知本文を確認する。JSZipの上流タグBlob照合不一致は失敗に変更。存在するソースマップでは全sourcesを記録し、出所・ライセンスは未解決のままとする。欠落マップも未解決と記録。詳細レポートは既存のランナー内限定運用を維持。
- 新規単体テスト19件、既存の管理テスト109件と合計128件がローカルNode.js v22.16.0で合格。audit-bundle.mjsは構文確認済み、実パッケージを使う統合監査・ブラウザ検証・アプリ単体45件は未実行。
- ビルド・取得スクリプト、既存アプリ、ワークフロー、正式配布条件、LOCKED設定は変更しない。GitHub CI未実行。

## 未解決（R1承認前に必要）
1. npm固定tarballを再取得し、強いSHA-512固定値・原文・実バンドルを照合。候補の歴史的SHA-1 3件（pako 1.0.5、immediate 3.0.6、setimmediate 1.0.5）には独立した強いハッシュ証拠を追加する。
2. pdf-libのソースマップ内の全コードと候補原本の不一致・未分類部分を確認。標準フォントの内包データ、JSZipの実モジュール、PDF.jsの全マップソースと内部依存・資産を特定。未対応の出所・通知を明示。
3. CMaps・標準フォントの各ファイルのライセンスと著作権表示の対応表を完成。原文通知の不足・変更の有無・ライセンス条件を独立レビュー。検証専用のPlaywright・Noto CJKと配布物を区別。
4. 完全な依存/資産台帳、正式通知ファイル、再現ビルドの証拠を作成。正式承認前の生成物・詳細ログは公開・永続保管しない。独立レビューとユーザーの個別明示承認までR1をOPENとする。

## PR #7 統合監査結果（2026-12-11）
[Actions 48784646658](https://github.com/Shigey0705/exam-grader-public/actions/runs/48784646658)、対象 266dd76f060c08fc7207ec98ae85c3b974e646db、初回試行、両ジョブ全ステップ成功。単体173/173、固定npm SHA-512、資産集合・実バイト監査、正式版拒否、ブラウザ回帰、架空120人負荷・独立PDF検証、削除に合格。Artifacts・Releases 0。Contents/Metadata read。HTML SHA-256: 3d9e92a799c388dc10e707f471ebef0d92f7be7c89f95b1cfa4d9e553d9d7eb1（初回48773448381と一致、全ビルド再現性の保証ではない）。詳細レポートは削除され、候補依存の個別照合結果は未取得。checkoutのNode20廃止警告あり。

## PR #8 上流資産固定表・Liberation Sans訂正
- PDF.js v6.5.438 が指すコミット 0a4153349dc473ba950fc17941c5ca7eda43c1de を確認。固定コミットの [bcmaps](https://github.com/mozilla/pdf.js/tree/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/bcmaps) と [standard_fonts](https://github.com/mozilla/pdf.js/tree/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts) のGitHub APIディレクトリ一覧から、CMap 168・Foxit PFB 10・Liberation TTF 4・通知3、計185件のパス、Git Blob SHA-1、サイズ、カテゴリを licenses/pdfjs-assets.tsv に記録した。READMEと.gitattributesは非同梱対象。これは上流のメタデータであり、npm資産との一致はまだ未確認。
- [標準フォントREADME](https://github.com/mozilla/pdf.js/blob/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts/README.md)（blob 7ee4ce37db96690cb809a320bb4c851d62580e70）はLiberation Sans 1.07.4の未改変上流版とGPL v2＋フォント例外を明示。2.0以降のSIL OFL 1.1と混同していたTHIRD_PARTY_NOTICES.mdを訂正。 [LICENSE_LIBERATION](https://github.com/mozilla/pdf.js/blob/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts/LICENSE_LIBERATION)（blob 213c182658826562cdcc02472a4e0869e225f64d）原文を確認。例外がアプリ全体のGPL化を自動的に要求するとは断定しない。HTML配布時のフォントそのものの対応ソース提供その他の条件、例外の適用範囲は独立レビューで解決する。フォント置換はR4に影響し得るので未実施。
- 新規 audit-upstream-assets.mjs は上流表の集合・件数・サイズ・Git blob、既存インベントリのSHA-256を照合し不一致時停止。npm tarballの強い固定SHA-512を補完するものでSHA-1単独の信頼根ではない。既存audit-bundleに接続。架空データ16件をローカルNode.js v22.16.0で合格。実パッケージとの統合検証、既存173件の再実行、GitHub CIは未実施。
- 次回は監査結果の限定的な要約出力（資産件数・候補依存照合状況・ハッシュ等）を設計し、詳細ログ・HTMLは公開しない方針を維持。歴史的SHA-1候補3件の追加固定証拠、全ソースマップ分類、pdf-lib内包フォント、正式通知、Liberationの配布条件、独立レビューが残る。R1はOPENのまま。

## PR #9 安全な監査要約とLiberation再配布準備
- PR #8は e29c000c5486f8107347cb3ad105682fac2a8c43 にマージ。185件の実物照合はまだ未実行。
- audit-summary.mjs は既存の詳細レポートから固定した候補9種・バンドル4種の識別子、件数、SHA-256、真偽値のみの新規オブジェクトを構築する。HTML本文、ライセンス本文、任意パス、ソース名、入力の自由記述を出力しない。異常時は固定エラー文で失敗し、元の例外内容を公開しない。件数・ハッシュ・185件一致・JSZip一致を検査。候補の通知0件・ソース比較0件やマップ欠落は未解決情報として表示する。要約は真正性・ライセンス完全性を単独で証明しない。ステータスはR1_OPEN固定。
- 既存manual-validation.ymlの監査成功後にこの要約を出力する1行のみ追加。手動起動・読み取り専用・標準ランナー・初回試行・タイムアウト・詳細ログ削除・正式版拒否を維持。Artifacts・Releases・HTML・詳細レポートのアップロードは追加しない。既存の公開模擬検証ワークフローは変更しない。
- 新規17件の架空データ単体テストをローカルNode.js 22.16.0で合格。既存189件の再実行・実パッケージ照合・GitHub CIは未実施。次回は合計206件の単体、185件実物照合、安全要約、HTML SHA-256、ブラウザ・120人負荷を確認。Actionsは別途明示承認後に新規手動起動1回のみ。
- Liberationの上流[1.7系README](https://github.com/liberationfonts/liberation-1.7-fonts) は1.07.4のTTF配布物とSFDソースtarballを別々に案内する。[Debianソースパッケージ](https://packages.debian.org/bullseye/sparc/fonts-liberation) にも1.07.4のorig.tar.gz候補がある。これらは取得元候補であり、原本を取得・ハッシュ照合・展開・ビルド確認したわけではない。
- [GPL v2 第3節](https://opensource.org/license/gpl-2.0) を踏まえ、保守的な案として対応ソース（SFD、ビルドスクリプト、原文通知、必要な変更情報）を確定し、正式HTMLと同じReleasesから無償で取得できるようにする。上流リンクだけへの依存を避ける。実際に同梱するTTF4件との対応関係、例外適用範囲、必要な提供内容、学校の配布権限、独立レビューは未確定。アプリ全体のライセンス変更やフォント置換は行わない。ソースアーカイブ取得・保管・公開も今回は行わない。

## PR #9 統合監査実績（2026-12-11）
[Actions 48787266359](https://github.com/Shigey0705/exam-grader-public/actions/runs/48787266359)、対象 d4ed11ba4a46d02a4e9cb896a648eeb45fe8e1b2、所有者の初回手動起動。両ジョブ全ステップ成功、単体206/206、上流185/185（CMap168・フォント14・通知3）、ブラウザ回帰・架空120人負荷・独立PDF検証・削除成功、Artifacts/Releases 0、Contents/Metadata read。HTML SHA-256 3d9e92a799c388dc10e707f471ebef0d92f7be7c89f95b1cfa4d9e553d9d7eb1 は前回と一致。checkoutの既知の廃止警告あり。
- 安全要約: 9候補全て原文通知あり（tslib 2件、他各1件、計10件）。pdf-libの候補ソース比較は standard-fonts 3/3、upng 1/1、pako 1.0.10 32/32、pako 1.0.11 16/16、tslib 1/1、計53/53。これは比較対象の一致であり、すべての内部ソース・フォントデータのライセンス確定ではない。
- PDF.jsのmapは71/135 sources、外部候補0/6。pdf-libは179 sources、外部候補53。JSZip縮小版はmapなし、上流タグBlob一致。JSZip候補4種はsourceMatches対象外（比較0件）で、個別同梱コードの証明は未完了。
## PR #10 候補tarballの固定SHA-256
- 上記実行の R1_SAFE_SUMMARY に記録された9候補のtarball SHA-256を audit-candidate-pins.mjs に固定。取得後、既存の上流lock SRI及びnpmメタデータのSHA-512検証に加え、tar一覧取得前に実バイトのSHA-256を検査し不一致を拒否する。歴史的SHA-1固定値のみの3候補にも強い観測済みSHA-256を追加する。ただしこれは監査実行に基づく再取得時の固定値であり、独立した上流署名・ハッシュの代替ではない。
- 新規17件のローカルNode.js v22.16.0テストは全件合格（固定値・改変・未知候補・異常入力の拒否）。実tarballによる新しい検査の実行、既存206件の再実行、GitHub CIは未実施。次回予定223件。HTMLビルド・固定バージョン・通知生成・ワークフロー・公開ロック・全Rゲートは変更しない。
- JSZip v3.10.1の [非縮小dist/jszip.js](https://github.com/Stuk/jszip/blob/v3.10.1/dist/jszip.js)（blob 60fbb41a69199bb15368a5e6f78110b828ad99af）を取得。pako、lie、immediate、setimmediateの参照とreadable-streamのブラウザ向け参照を確認。非縮小版の構造証拠であって縮小版の個別バイト照合ではない。候補原本とモジュールの対応・縮小版との同等性、全PDF.js外部ソース分類、pdf-lib内包フォント、Liberation対応ソースの実物・提供条件、独立レビューが残る。R1はOPEN。

## PR #11 JSZip構造検査修正とモジュール照合
- 失敗原因: 固定タグ非縮小版 dist/jszip.js（Git Blob 60fbb41a69199bb15368a5e6f78110b828ad99af）のモジュール16の依存表が {"stream":undefined} で、JSON.parseでは拒否される。ユーザー承認後、当該位置の完全一致リテラルのみ例外とし、他はJSONと1〜54の整数IDに限定。eval、Function、バンドル実行は使用しない。上流取得済みテキストに同じ構造検査条件を適用し、54モジュール・19候補を確認。
- npm非縮小版のGit Blob固定値を検査後、19モジュールと固定済み候補4種の原本を比較する。前後空白と既知のglobalラッパーを除く正規化比較で、完全バイト一致や縮小版の再現ビルドではない。候補欠落・不一致・複数一致は未解決として残す。構造・ハッシュ異常は停止。安全要約v2は固定4識別子と比較件数・正規化一致件数のみ追加し、任意本文・パスは出力しない。R1_OPEN固定。
- ローカルNode.js 22.16.0で新規モジュール20件と要約19件の計39件合格（従来17件含む、純増22件）。その他の既存テスト、実npm候補の比較、GitHub CIは未実行。次回全245件予定。HTML生成、ライセンス通知本文、ワークフロー、公開ロック・R1〜R6は変更しない。縮小版との対応、実原本比較結果、PDF.js外部ソース、内包フォント、対応ソース提供と独立レビューは引き続き未解決。

## PR #11 統合監査実績（2026-12-11）
[Actions 48792508409](https://github.com/Shigey0705/exam-grader-public/actions/runs/48792508409)、対象 4aa79293b5be910200f5e2c81127f6da502e2496、所有者の初回手動起動。全ジョブ・ステップ成功、245/245単体、185/185上流資産、pdf-lib候補53/53、JSZip非縮小版の4種19/19正規化一致（immediate 1、lie 1、pako 16、setimmediate 1）、固定9種SHA-256、通知10件、ブラウザ・120人負荷・独立PDF検査・削除成功。HTML SHA-256 3d9e92a799c388dc10e707f471ebef0d92f7be7c89f95b1cfa4d9e553d9d7eb1は前回と一致。Artifacts/Releases 0、Contents/Metadata read。checkoutの既知の廃止警告あり。
## PR #12 フォントデータの出所・条件確認
docs/R1_FONT_DATA.mdに固定上流のAFM 14件・文字コード3件、原文の個別条件、変換処理、Liberation対応ソース候補、JSZip縮小版のビルド設定の証拠と未解決事項を記録。特にAdobe AFMとUnicode通知保持の条件はMITコードとは別に扱う。Win1252個別許諾、圧縮実データの対応、PDF.js外部6ソースの分類、Liberation対応ソースの実物検証、縮小版再現性・正式通知・独立レビューが残る。文書のみ変更し、コード・依存・ワークフロー・配布物は変更しない。テストの追加・再実行なし。R1 OPEN。

## PR #13 圧縮フォントデータ監査と一括受入整理
- 未コミット作業領域の前回テストを発見。encode関数の余分な閉じ括弧を修正。Node.js 22.16.0で新規12件と既存JSZip20件・要約21件の合計53件成功（純増14件、次回全259件）。
- 固定済みstandard-fonts tarballのes/libにある標準14フォントと文字コード1件の圧縮JSONを対象とする。正規base64、入力1MiB・展開2MiB上限、フォント識別、文字コード3群、es/lib一致を確認。pdf-lib.min.jsの引用符付き同一base64リテラルの有無とAdobe著作権Noticeの目印を検査する。候補欠落・リテラル未検出・通知目印欠落は未解決として数える。安全要約v3には件数のみ追加。
- これはリテラル存在と通知目印の検査であり、全AFM原本からの変換再現、実行時利用、完全通知保持や再配布許諾の証明ではない。実npm検証・残りの既存テスト・GitHub CIは未実施。配布用HTMLの内容・ビルド・ワークフロー・固定依存・ロックを変更しない。
- R1〜R6の既存証拠・不足・一括受入の条件はdocs/ACCEPTANCE_REVIEW.mdに整理。個別ゲート承認は引き続き必要。

## PR #14 中断した統合監査のR1証拠
[run 48799648823](https://github.com/Shigey0705/exam-grader-public/actions/runs/48799648823) の安全要約v3はfontData expected/found/embedded=15/15/15、fontNoticeMarkers=14、HTML SHA-256 3d9e92a799c388dc10e707f471ebef0d92f7be7c89f95b1cfa4d9e553d9d7eb1。固定候補9種、53/53ソース、19/19 JSZip、185/185資産も前回一致。単体259/259成功。依存取得遅延後、ブラウザ検証中に取消、120人負荷・独立PDF検査は未実施。実行全体を合格と扱わない。通知目印は完全な著作権表示保持や法的許諾を証明しない。R1 OPEN。詳細はdocs/ACCEPTANCE_REVIEW.md。
