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
