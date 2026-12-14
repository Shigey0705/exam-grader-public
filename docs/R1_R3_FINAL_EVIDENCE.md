# R1・R3 最終証拠補完（2026-12-14、未承認）
基準35e6671079bcc6c99101aef5b31163cf8cf11f13、[統合監査49247426134](https://github.com/Shigey0705/exam-grader-public/actions/runs/49247426134)：353/353単体、16/16工程、185資産、候補9、圧縮15、非縮小JSZip19、架空120人独立検査合格。HTML SHA-256 649ca26d8984c1238d738b4419052b3a57f6435856560cb6707f37d8532fc66a は変更前検証HTML。通知追加後のSHAは次の承認済み監査で確定。全R OPEN、LOCKED。独立レビュー未実施。

## Liberation
固定PDF.js上流 0a4153349dc473ba950fc17941c5ca7eda43c1de の external/standard_fonts/README.md（blob 7ee4ce37db96690cb809a320bb4c851d62580e70）とLICENSE_LIBERATION（213c182658826562cdcc02472a4e0869e225f64d）を再取得。未改変1.07.4 TTF4件、GPL v2＋例外。更新はglyph order/width/factors再生成を伴うため不採用。上流 https://github.com/liberationfonts/liberation-1.7-fonts はSFD tarballを案内。Debian https://packages.debian.org/ja/source/bullseye/fonts-liberation のorig.tar.gz MD5 29e1482c6e568503138f7420597e635d は補助証拠のみ。Debian .dsc（deb.debian.org / archive.debian.org）、Cygwin sha512.sum（sourceware.org / gcc.gnu.org / huaweicloud mirror）、アーカイブ実物の取得は失敗。強い上流ハッシュ・署名・実バイト・TTF対応関係・対応ソース提供条件は未確定。取得できなかった物をコミットしない。独立レビュー後、正確な対応ソースとビルド用ファイルを同じReleasesから提供する案を検討。未確定なら配布不可。

## AFM・文字コード
固定 Hopding/standard-fonts 41a6440267de5456042c7bcbac5ec65065e2ef69 の14 AFMの著作権/権利表示28行を補足通知と空白正規化比較し28/28一致。MustRead.html（6dada97b1f761948b988eefd0de6a6ad743eb3c4）の添付、表示保持、変更明記、許諾段落保持が必要。原本変換では同一Commentキーが上書きされる。既存通知は維持。
新規監査は同じ固定AFM原本の行順の [N,WX] と [左,右,KPX] をJSON UTF-8 SHA-256化した14固定値と、実圧縮JSONの対応する投影を比較する。変換処理 parseCharacterMetrics.ts はC/B/Lを省略、parseKernPairs.ts はKPXを抽出。ヘッダー全項目や圧縮バイト再現、権利許諾の検証ではない。文字コード3群は上流parseWin1252/parseZapfDingbatsOrSymbolの規則でUnicodeキーごとに[Unicode,コード,グリフ]を生成し、数値順JSON SHA-256の固定値と照合する。元データをリポジトリにコピーしない。固定値作成は原本取得後のV8 SHA-256実装（abcの既知ベクトル確認）。新規監査の実npm圧縮データとの一致はまだ未実行。欠落・不一致は統合監査で拒否する。
CP1252原典 https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/CP1252.TXT （1998-04-15/2.01）と掲載ディレクトリ https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/ 、現行 https://www.unicode.org/copyright.html および https://www.unicode.org/license.txt を取得。Public配下のデータに一般条件が適用されることは支持証拠だが、Microsoft由来データの個別条件・変換物への適用と最終通知は独立レビュー未完了。
新規発見：parseWin1252.ts（a2f1cdbd1914dc97631c0f33f22780b8f66cd1ce）はPDFKitの固定 83f5f7243172a017adcf6a7faa5547c55982c57b/lib/font/afm.js（4aa1991e109658666190b61b9e7212a9af41d026）を参照。グリフ名256/256が空白分割後に順序も一致。固定LICENSE（5f5982ee81b9f832d48fcd6a516bf98ef539f5c9、MIT、Devon Govett 2014）を補足通知へ原文追加。これはCP1252の法的判断を代替しない。

## PDF.js外部ソース
既存7通知（qcms 2/Brotli 1/JBIG2 2/OpenJPEG 2）は維持。WASMバイナリは同梱しない。新規監査は実worker mapから従来と同じ外部候補述語で6件を抽出し、パスの固定カテゴリ分類とパス・sourcesContentのJSON文字列SHA-256を記録する。分類はパスによる候補にすぎず、未分類/複数一致は明示する。既存CIの詳細一時レポートと固定値の安全な補足ログを利用、任意パスや本文は公開ログへ追加しない。実map未取得、6件の内容・対応ライセンスの独立照合は未完了。

## JSZip
固定v3.10.1のdist非縮小Blob 60fbb41a69199bb15368a5e6f78110b828ad99af、縮小ff4cfd5e8fdc49176c2d1d409afa897f40be01f4 と19モジュール一致を再利用。固定Gruntfile.js（9f1b1b885ffa91c453194db358615ada4c1496e2）とpackage-lock.json（c275b7f474aa49be87176ba23c97870f55ec039c）から grunt 0.4.5、browserify 13.0.1、grunt-browserify 5.0.0、grunt-contrib-uglify 4.0.1、その内包uglify-js 3.6.0 を特定。uglify-js SRI sha512-W+jrUHJr3DXKhrsS7NUVxn3zqMOFn0hL/Ei6v0anCIMoKC93TjcflTagwIHLW7SfMFfiQuktQyFVCFHGUE0+yg==。旧開発ツール一式は導入しない。隔離環境において固定SRIの縮小器・固定非縮小入力・固定banner・Gruntfileの実オプションを検証し、出力バイトと固定縮小Blob/実npmを比較する必要がある。npmへのDNS/取得制限により縮小器原物取得・再現実行は未実施。CIで追加の古いツールを実行しない。NOT_RUN。

## R3
2026-12-14 公開情報を再確認。以下は特定アドバイザリとの比較であり全依存へのDB照会ではない。
- pdfjs-dist 6.5.438: GHSA-wgrm-67xf-hhpq / CVE-2024-4367（修正4.2.67）、GHSA-hq66-cqwq-w95j / CVE-2026-16633（対象>=5.6.83 <6.2.108）範囲外。isEvalSupported/enableScripting/useWasm/useWorkerFetch=false、CSP connect-src none。未知の解析/CPU/メモリリスクは残る。
- jszip 3.10.1: GHSA-jg8v-48h5-wgxg / CVE-2021-23413（3系修正3.7.0）、GHSA-36fh-84j7-cv5h / CVE-2022-48285（修正3.8.0）範囲外。backup-uiはinspectBackupZipをloadAsync前に実行、STORE限定、上限・ヘッダ・CRC・ファイル構成を検査。実行時解凍リスクの軽減であり全JSZipの安全性を保証しない。
- pdf-lib 1.17.1: upstream issue #1773 open、#1777 closed/completed（API状態のみ、修正済みを意味しない）。固定src/utils/strings.tsとPDFString/PDFHexString、PDFDocument.tsを照合。dateRegexは有限個の固定幅要素。現行入力/復元/出力のloadはupdateMetadata:false、出力はcreate/copyPages、既存入力の日付取得関数を明示呼出ししない。到達可能性は低いという暫定静的評価、全経路・実行時間の保証なし。#1777に関する固定DecodeStream.ts（62dda11ceb9bf243e8401ebfa4bfb54716def826）の上限なしを確認、アプリ側の5デコーダABI・64MiB/stream・128MiB/load新規割当・拒否保持・finallyを維持。PDF.js・他割当・CPU時間・取消の最悪時を保証しない。上流DecodeStreamにMozilla Apache-2.0由来表示あり、PDF.jsのApache原文が既にHTMLに収録されるがpdf-lib内の派生コードの全通知/改変表示を追加審査。
- 固定候補9：@pdf-lib/standard-fonts 1.0.0、@pdf-lib/upng 1.0.1、pako 1.0.5/1.0.10/1.0.11、tslib 1.11.1、immediate 3.0.6、lie 3.3.0、setimmediate 1.0.5。既存固定ハッシュ/原本一致を利用。網羅的なOSVバージョン別照会・未分類依存のSBOM・外部コードの脆弱性評価は未完了。未照会を脆弱性0件と扱わない。
- 原典 https://github.com/advisories/GHSA-wgrm-67xf-hhpq https://github.com/advisories/GHSA-hq66-cqwq-w95j https://github.com/advisories/GHSA-jg8v-48h5-wgxg https://github.com/advisories/GHSA-36fh-84j7-cv5h https://github.com/Hopding/pdf-lib/issues/1773 https://github.com/Hopding/pdf-lib/issues/1777 。

## 最終判定と承認
実ソース/縮小器取得不能、網羅DB照会、独立レビューはOPEN。新規補足ログのstatusはR1_R3_OPEN固定、Liberation NOT_VERIFIED・JSZip NOT_RUN・脆弱性 INCOMPLETE・独立レビュー PENDING。新しい投影件数/ハッシュ一致は技術的な部分証拠のみ。既存R1_SAFE_SUMMARY schemaVersion 3 と全必須監査工程を維持する。変更は監査・通知・文書・単体テストのみ、採点ロジック/依存/workflow/ゲート/ロック/正式版生成拒否は不変。今回Node全単体・実ビルド・統合監査・再現縮小・独立レビューは未実施。既存の合格証拠を利用するが新しいHTMLのSHAは監査後に確定する。通知だけの変更であっても最終候補の表示・ハッシュへの影響を確認する。公開、ロック解除、実データ、Codex、有料登録なし。
