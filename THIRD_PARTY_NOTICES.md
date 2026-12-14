# 外部ライブラリ（検証版）
配布用の正式HTMLは未作成。検証HTMLのみをCIで生成する。
| コンポーネント | 版 | ライセンス・参照元 |
|---|---|---|
| PDF.js | 6.5.438 | Apache-2.0 — https://github.com/mozilla/pdf.js |
| Adobe CMaps (同梱資産) | PDF.js同梱版 | BSD系3条項 — npm tarball cmaps/LICENSE、https://github.com/adobe-type-tools/cmap-resources |
| Foxit標準フォント (同梱資産候補) | PDF.js 6.5.438上流の10 PFB | PDFium BSD系、LICENSE_FOXIT |
| Liberation Sans (同梱資産候補) | 1.07.4、上流4 TTF | GPL v2＋Liberationフォント例外、LICENSE_LIBERATION（2.0以降のSIL OFL 1.1ではない） |
| pdf-lib | 1.17.1 | MIT — https://github.com/Hopding/pdf-lib |
| JSZip | 3.10.1 | MITを選択（MIT OR GPL-3.0-or-later）— https://github.com/Stuk/jszip |
| Playwright Core | 1.65.2 | Apache-2.0、検証専用、HTML非同梱 — https://github.com/microsoft/playwright |
| Noto CJK | CI OSパッケージ | SIL OFL 1.1、検証専用、HTML非同梱 |

npm tarball SRIは scripts/prepare-pdf-spike.sh に固定。生成時にPDF.js・pdf-libのライセンス原文とCMaps・標準フォントのLICENSE/NOTICE/COPYINGを読み込み、HTML内の閲覧可能な欄に掲載する。資産ライセンスが見つからなければビルド停止。フォント資産の改変は行わない。
pdf-libのバンドル内には標準フォントデータ、UPNG、pako、tslib等の依存コードが含まれる可能性があり、各実バンドル版・ライセンス・著作権表示を照合する必要がある。PDF.jsのバンドル内依存・NOTICE・追加資産も対象。正式配布前に完全な一覧、全文通知、取得元・改変有無、独立したレビューを完了するまでリリース不可。JSZip 3.10.1を検証版に導入。固定SRIは公開lockfileで確認した値と照合し、LICENSE.markdownをHTMLに内包。JSZipのバンドル内依存（pako等）の完全な通知監査はR1で必須。ライセンス記載は法的意見や完全監査の宣言ではない。

## STEP 10-3 追加証拠
PDF.js v6.5.438 の実バンドルマップで qcms、Brotli、JBIG2、OpenJPEG ラッパーを確認し、タグの原文7件と Git blob SHA-1 を licenses/pdfjs-external-notices.txt に収録。検証HTMLへ追加する。WASMバイナリそのものは同梱しない。
- pdf-lib v1.17.1 の公開 yarn.lock（https://github.com/Hopding/pdf-lib/blob/v1.17.1/yarn.lock）から標準フォント1.0.0、UPNG1.0.1、tslib1.11.1、pako1.0.10/1.0.11の候補を抽出。
- JSZip v3.10.1 の公開 package-lock.json（https://github.com/Stuk/jszip/blob/v3.10.1/package-lock.json）と非縮小タグdistのモジュール構造からpako1.0.5、lie3.3.0、immediate3.0.6、setimmediate1.0.5を候補化。streamは外部参照のスタブ。縮小distにはソースマップがないためタグのGit blobと照合する。
- CIの scripts/license-candidates.mjs は候補tarballをインストールせず取得、公開lockのSRIとnpmメタデータのSHA512を照合し、原文通知を検証HTMLへ追加。pdf-libソースマップと候補原本の完全一致/不一致を記録。SHA1しかない歴史的lockは現代の強い独立検証ではない。候補の追加通知は完全な同梱依存の証明ではなく、実バンドルの未特定部分・全フォントデータ・再現ビルド・独立レビューをR1に残す。正式配布禁止。

## R1 継続監査
上流タグのライセンス・lockfile・追加通知照合と同梱資産の完全性検査の強化について docs/R1_LICENSE_AUDIT.md を参照。全ライセンス・出所の確定と独立レビューは未完了。

## Liberation Sans 訂正
PDF.js上流固定コミット 0a4153349dc473ba950fc17941c5ca7eda43c1de の external/standard_fonts/README.md と LICENSE_LIBERATION に従い訂正した。実npm資産と上流の完全照合は次回検証で実施。フォント例外の適用、対応するソースの提供方法を含む再配布条件の独立レビューは未完了。正式配布を承認しない。

## PR A：公開準備の最新証拠（2026-12-14）
基準コミット124141673975b7ae5e55b1847fc540284c86b37f、[統合監査49211911062](https://github.com/Shigey0705/exam-grader-public/actions/runs/49211911062)。R1_SAFE_SUMMARYから、上流185/185（CMap168、フォント14、通知3）、pdf-lib候補ソース53/53、JSZip非縮小版4候補19/19正規化一致、固定候補9種、圧縮データ15/15、通知目印14を確認。JSZip縮小版タグ照合は成功。PDF.js workerの外部6ソースの完全分類とJSZip縮小版との原本対応は未完了。監査の completeLicenseAudit は false のまま。完全なSBOM・再配布条件の確定ではない。

固定候補の内訳：@pdf-lib/standard-fonts 1.0.0、@pdf-lib/upng 1.0.1、pako 1.0.10 / 1.0.11（pdf-lib候補）、tslib 1.11.1、pako 1.0.5 / lie 3.3.0 / immediate 3.0.6 / setimmediate 1.0.5（JSZip候補）。原文通知・候補tarball SHA-256は固定監査の証拠を利用する。候補は実同梱の完全証明とは区別する。

Liberation Sans 1.07.4 は上流旧GPL v2＋フォント例外。対応ソース候補（https://github.com/liberationfonts/liberation-1.7-fonts 、https://packages.debian.org/ja/source/bullseye/fonts-liberation）は確認済みだが、実物の強いハッシュ・真正性・対応関係・配布時の提供条件は未確定。CP1252は https://www.unicode.org/copyright.html の一般条件と個別条件を独立審査する。フォント圧縮リテラルの一致は原典変換の再現や完全通知保持の証明ではない。

独自コードのMITは第三者のライセンスを上書きしない。正式版に含める独自MIT全文・完全第三者通知・必要対応ソースの配布方法を確定するまでR1 OPEN。現行の原文通知ファイルやビルド内容は変更しない。詳細は docs/PUBLICATION_READINESS.md。
