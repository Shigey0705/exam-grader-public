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


## 2026-12-15 統合追記（審査中・マージ不可）
本節は上記の取得状況を更新する。過去の失敗は履歴として保持する。基準 main `2a10f6db1a7c05e2dd2e309250a5a18161436005`、parent `35e6671079bcc6c99101aef5b31163cf8cf11f13`、tree は所有者提出JSON上の `f9558be681fb58467af6417542dd9f11337a0332`。PR #32の [統合監査49253659751](https://github.com/Shigey0705/exam-grader-public/actions/runs/49253659751) は両ジョブ（6/6、10/10）全ステップ成功、実checkoutはマージSHA、Artifact 0。APIのhead_shaはPR Head `2fe82e51f73325cee2b7bde4c7358890640919dc`。検証HTML SHA-256 `32c0500e80522a88c31f8bb20603e54684cab20b6c8928ddf98392c1e2fa8a13` はログと所有者提出JSONで一致。R1_SAFE_SUMMARY: 上流185、圧縮15、通知目印14、pdf-lib候補53、JSZip非縮小19、縮小タグ照合成功。R1_R3_SUPPLEMENT: AFM14/14・encoding3/3、外部worker6/6（qcms2、Brotli1、JBIG2 1、OpenJPEG1、未分類1）、全6本文ハッシュ取得。技術的部分証拠であり完全なライセンス・安全性審査ではない。

### 提出証拠の統合
- 所有者提出の最終JSON（2026-12-15 08:23 JST、ファイルSHA-256 `244682316024ea3fd7052301c9bf968d74ffec9ed8266cf74aab8181ab25363b`）は固定HTML、AFM/encoding、worker各ハッシュが監査証拠と整合。STOPPED / publication_authorized false / LOCKED / ALL_OPEN。npm 12件のOSV照会は2026-12-14T23:23:16.905839Z時点で該当なしとの提出記録。未索引・外部実装・後日の公表を対象とした網羅評価ではない。SMask/Mask 5/5はメモリ内単体検証のみ（PDFシリアライズ・描画・ラスタ割当なし）。JSZip固定縮小器3.6.0のSRI・SHA-256取得記録はあるが実行なし。原本の再取得・実行を行ったとは扱わない。
- 先行Liberation証拠（所有者提出のdistribution evidence、2026-12-15 08:03 JST）には同一固定対象の25候補探索完了、Debian fonts-liberation 1:1.07.4-11 の4字体完全一致が記録される。deb SHA-256 `efd381517f958b01969343634ffcbdd60056be7779af84c6f53a005090430204`、orig.tar.gz `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`、dsc `c9cb6abc8b8ab1887d78f5fc1aef1fc06a220efbfa3424ca7e8bc379242654ba`、debian.tar.xz `45ea32aab7eed82061493edbf5ef621d6fd7f074cb79ae45206014913ca5f313`。dsc記載ハッシュ一致、パッチ・rules・copyright等の取得記録を再利用する。署名、当時のビルドログ、実際の2021取得元、再現ビルド、法的対応ソース審査は未確定。後続JSONのHTTP 404（失敗URL未記録）は先行取得成功を否定しない。完全一致探索は終了。原本保管の確認と対応ソース提供の審査に限定する。フォント・アーカイブ自体は本PRに追加しない。

### 独立レビュー入力（未承認）
| 項目 | 今回の確認・残る最小条件 |
|---|---|
| Win1252 | Unicode Terms of Use（https://www.unicode.org/copyright.html）はPublic配下のData FilesにUnicode License v3を原則適用。ただし個別制限が優先。CP1252.TXT（https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/CP1252.TXT）はMicrosoft連絡先を示す。歴史資料L2/00-248（https://www.unicode.org/L2/L2000/00248-kent-mapping.htm）も通知保持条件の補助証拠。個別データ・変換物への適用、必要通知の原文確定を第三者がレビューするまでOPEN。 |
| Liberation | 取得済みソース・パッチ・ビルド設定と一致バイナリの対応を第三者が確認し、GPL v2＋例外の適用、完全な対応ソースの実物保管・提供方法を確定。単なるミラーURLだけで義務を満たすと扱わない。追加探索、署名確認、再現ビルドは法的・技術的必要性が示された場合に限る。 |
| JSZip | 既存タグ一致・19モジュール・固定SRIの証拠を再利用。縮小版と原本の対応を既存証拠で十分説明できるかを審査し、省略根拠を明示するか、必要時のみ隔離再現。現状NOT_RUN。 |
| PDF.js外部コード | 7通知は維持。6本文ハッシュの実ソース対応、未分類1件、版/改変・許諾・既知脆弱性・到達性が未確定。npm 12件だけで全依存安全とはしない。固定上流の特殊画像フォールバックとBrotli経路を精査し、既存防御で説明できない場合のみ変更。 |
| SMask/Mask | 現行src/pdf-export.jsの共通検査は全間接オブジェクトと辞書・配列・ストリーム辞書を走査しImage寸法を制限。src/pdf-input.jsはPDF.js起動前に共通検査を呼ぶ。提出単体試験は全PDF形式の保証ではない。正常・上限超過・間接/入れ子・不正参照等を小さな架空PDFで実処理経路から確認。実入力の危険な展開を発生させない。失敗時のみ最小修正。 |
| 残存リスク | pdf-lib #1773/#1777、デコード割当以外のCPU/メモリ・取消の限界を最終レビューに残す。OSV照会を最終候補確定時に更新。 |

### 今回の実装範囲と停止条件
この追記は文書のみ。実行時コード、依存、通知本文、workflow、生成HTML、release/control.json、RELEASE_GATE.mdは変更しない。固定npmの取得に必要なネットワーク名前解決が利用できず、実ソース照合・縮小器実行・新規ブラウザ試験は未実施。独立した第三者の法務/セキュリティレビューは未実施（本追記はその代替ではない）。未確定の修正を推測実装しない。同一ドラフトPR内に必要な修正と検証を集約する方針だが、現時点で完成・合格・マージ可能とはしない。現行Actionsは承認マージ後の初回自動統合監査以外は別承認を要し、マージ前CIを勝手に起動しない。全R OPEN、LOCKED、正式版生成・公開・ロック解除・実データ・Codex・有料登録・自動再試行禁止を維持。

## 2026-12-15 検証合理化・最終補完の判断（所有者承認済み方針、ゲート未承認）
v4提出JSON SHA-256 `03aa614d9d1d3cbcd7526161a9de8e82ed589eecc8672b766ab7b7e526545d67`。基準SHA・PR #33旧Head・候補通知再構成・preview SHA-256（32c0500e80522a88c31f8bb20603e54684cab20b6c8928ddf98392c1e2fa8a13）一致。PDF.js固定上流0a4153349dc473ba950fc17941c5ca7eda43c1deと6/6原本一致（外部5、core standard_fonts.js 1、blob 5bfed74643645b4a3ddf26e5413d28bc5557b15d）、外部通知7/7、README4件、WASMファイル非同梱。v3/v4の取得成功を再利用し、同じ照合・Liberation完全一致探索・AFM/Encodingの再実施を終了する。v4はJSZip縮小器のsource-map不足で停止。出力比較は未実施、ブラウザと脆弱性照会も未実施。成功と扱わない。
- JSZip: 実npm縮小版と固定タグblob ff4cfd5e8fdc49176c2d1d409afa897f40be01f4一致、固定非縮小版blob 60fbb41a69199bb15368a5e6f78110b828ad99af、候補19/19正規化一致、固定SRIと通知を根拠に、1バイト単位の縮小再現は今回の追加必須検証から外す（WAIVER_PROPOSED、第三者レビューにて妥当性確認）。既存監査のNOT_RUN表示は維持し、再現成功とはしない。古い縮小器を追加導入・実行しない。
- Win1252: https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/ のTerms of Use適用表示、https://www.unicode.org/copyright.html のデータ一般条件と個別条件優先、https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/CP1252.TXT のヘッダー（Microsoft連絡先、General notes none、個別許諾本文なし）を2026-12-15再確認。https://www.unicode.org/license.txt のUnicode License v3は通知の同梱または付属文書掲載を条件とする。一般条件の適用を支持するが個別権利判断は未承認。最終レビューで許諾・通知文を確定するだけとし、変換データの再照合は不要。
- Liberation: Debian 1:1.07.4-11の4字体一致・ソース/パッチ/設定の既存ハッシュを使用。GPL v2＋例外の条件を確認し、正式配布時に同じ配布場所から完全な対応ソース（orig、Debianパッチ・設定、ライセンス等）の実物を取得可能にする。実物の保管・完全性・提供方法の確認は残る。署名/ビルド再現/歴史的取得元の探索は独立レビューで不可欠と判断されない限り追加しない。
- 外部脆弱性の絞り込み（2026-12-15、候補評価であり網羅的照会・版対応確定ではない）：qcmsのICC処理の報告 CVE-2012-1960、CVE-2018-12366（https://www.mozilla.org/en-US/security/advisories/mfsa2012-50/ 、https://www.mozilla.org/en-US/security/advisories/mfsa2018-17/）、OpenJPEG/PDFiumの報告 CVE-2016-1681、CVE-2016-5154（https://nvd.nist.gov/vuln/detail/CVE-2016-1681 、https://nvd.nist.gov/vuln/detail/CVE-2016-5154）。Brotli C decoder 1.0.3〜1.2.0のCVE-2026-111497（https://www.cve.org/CVERecord?id=CVE-2026-111497）はJavaScript移植版や対象ブラウザの実装へ直接適用できるとは確定しない。WASM非同梱、useWasm:false、既存のICCBased/OutputIntents、JPXDecode/JBIG2Decodeの辞書拒否で通常の対象経路を減らす。内包ラッパーの元実装版未確定、inline image・別経路・ブラウザネイティブデコード・CPU/メモリの残存リスクは独立評価が必要。未照会を0件にしない。最新のnpm12件照会は正式候補の最終監査時のみ更新。
- Brotli: 固定PDF.js src/core/parser.js のmakeFilterはBrotliDecode分岐を持ち、makeInlineImageからもfilterを呼ぶ。brotli_stream.jsはネイティブDecompressionStreamとJSフォールバックを持つ。通常のストリーム辞書・間接名・配列を対象とする現行共通拒否リストにBrotliDecodeを追加し、独立qpdf辞書検査・操作説明・既存ブラウザ回帰へ反映。本文・inline imageまで完全拒否できるとの主張はしない。この残存経路は正式公開前のセキュリティレビューで判定する。依存バイト自体は変更しない。
- SMask/Mask: v4までの5/5オブジェクトグラフ証拠と既存CIを再利用し、全PDF形式の網羅検証は追加必須から外す。小さい実PDFのSMask/Mask取り込み・プレビュー各1、寸法上限超過の間接マスク各1を既存統合監査に追加する。巨大ラスタを生成しない。Brotliの辞書拒否2例と合わせ、追加専用Colabを要求せず次の承認済み統合監査で確認する。新規試験は未実行。
- 残る必須事項は、(1) Win1252通知・Liberation対応ソース提供の独立法的レビューと必要な実物準備、(2) 上記残存経路・脆弱性の独立セキュリティレビュー、(3) 最終候補の既存統合監査と影響範囲に限定した実機確認、(4) R1〜R6の別途所有者承認。R5/R6の未確定な学校運用・性能確認は免除しない。新規機能、追加専用Colab、全面的な再現ビルド、無関係な依存更新は要求しない。
- 本変更は審査記録、通常PDF辞書の保守的Brotli拒否、既存回帰への小さな架空ケース追加のみ。新しいHTMLハッシュは未確定、CI未実行、独立レビュー未実施。R1〜R6 OPEN、LOCKED、正式版生成・公開・実データ・Codex・有料登録・自動再試行禁止。マージ・正式公開・ロック解除は別途承認まで禁止。

## 2026-12-15 最終内部審査・配布前の残条件（独立審査ではない）
所有者提出v4 JSONの実ファイルSHA-256 03aa614d9d1d3cbcd7526161a9de8e82ed589eecc8672b766ab7b7e526545d67 をローカルで再照合済み。固定基準とPR差分を確認。完了済み原本探索、JSZip再現、専用Colabは再実施しない。
- Win1252: Unicode公式Terms 2(2), 3(1), 3(3) と公式license.txt（2026-12-15、Copyright © 1991-2026）、CP1252.TXTヘッダーを再確認。原本の表示と上流変換の説明を保持し、standard-fonts-data-notices.txt にUnicode License v3全文を予防的に追加。個別権利条件に優先するという主張や法的確定は行わない。独立審査で追加条件が判明した場合に限り対応する。
- Liberation: 固定PDF.js LICENSE_LIBERATION（blob 213c182658826562cdcc02472a4e0869e225f64d）のGPL v2第3条は対応ソースの提供条件を規定。同じ場所からの等価なアクセスを採用する方針。既存提出記録のDebian 1:1.07.4-11を固定し、正式配布前に以下の実物を同じ配布場所で提供可能な状態とする。取得・保管・提供は今回未実施であり、URLのみをもって義務履行とはしない。dsc、orig、debian tarを一組として保持し、SFD・パッチ・ビルド/インストール用スクリプトと権利表示を含む完全な対応関係を独立審査で確認する。取得元は https://archive.linux.duke.edu/debian/pool/main/f/fonts-liberation/ （既存提出証拠）。
  - fonts-liberation_1.07.4.orig.tar.gz : ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406
  - fonts-liberation_1.07.4-11.dsc : c9cb6abc8b8ab1887d78f5fc1aef1fc06a220efbfa3424ca7e8bc379242654ba
  - fonts-liberation_1.07.4-11.debian.tar.xz : 45ea32aab7eed82061493edbf5ef621d6fd7f074cb79ae45206014913ca5f313
  - 照合用バイナリ fonts-liberation_1.07.4-11_all.deb : efd381517f958b01969343634ffcbdd60056be7779af84c6f53a005090430204 （配布必須ソースではない）
- セキュリティ: 既存OSV12件の記録、6/6ソース同定、7/7通知、固定上流のparser/filter経路を再利用。公式 https://github.com/mozilla/pdf.js/security/advisories と https://www.cve.org/CVERecord?id=CVE-2026-111497 の報告を再確認。後者のCデコーダへの影響は、組込みJS移植版・ブラウザ実装にそのまま適用できない。通常辞書のBrotli拒否と独立検査、代表SMask/Mask回帰を維持。inline image・ネイティブデコーダ・CPU/メモリの残存リスクを評価せずに安全と断定しない。全依存の無脆弱性証明や追加の全形式検証は要求しない。正式公開前に独立評価で残存リスクの受容可否を判断する。必要な対策が見つかった場合のみ修正する。
- マージと公開の区別: このPRはLOCKEDの開発候補のみ。既存manual-validation.ymlは所有者承認Squash merge後の初回のみ実行するため、Headに対するマージ前統合CIは存在しない。通常の成功済みCI条件を満たしたとは扱わない。過去の例外承認は今回に流用しない。差分審査後に所有者がこのPRに限ってマージ前CI未実行を明示例外承認した場合のみ、マージ後の統合監査へ進む候補。失敗・不一致・skip時は停止。独立レビュー・対応ソース実物保管・R1〜R6承認と正式公開は別条件。現段階では正式公開不可。
- ローカルNode環境は存在するがGitHub直接取得に必要なDNSが利用できず、固定依存を用いた実ビルド/CIは未実行。GitHubコネクタによる差分確認は実行検証の代替ではない。今回の通知変更後HTML SHA-256は新規統合監査で確定。ゲート、workflow、依存、公開権限、ロックは変更しない。独立した第三者による承認は得ていない。
