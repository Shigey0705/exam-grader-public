# 正式公開準備・証拠台帳（PR A）
2026-12-14 / 全ゲートOPEN / LOCKED。公開準備方針の記録であり、承認メタデータ、独立レビュー報告書、正式版生成許可ではない。

## 基準と証拠
- ソース基準：124141673975b7ae5e55b1847fc540284c86b37f、PR #29 Head 0669731a5e899922341e5beec672c6edd271b680。
- [PR #29](https://github.com/Shigey0705/exam-grader-public/pull/29)、[統合監査49211911062](https://github.com/Shigey0705/exam-grader-public/actions/runs/49211911062)：初回 pull_request、自動統合監査、foundation 6/6、offline-browser 10/10、全成功。実checkoutはマージコミット。PDF/APP/DEMO PASS、架空120人・独立PDF検査成功。公開Artifactなし。
- 検証HTML SHA-256：649ca26d8984c1238d738b4419052b3a57f6435856560cb6707f37d8532fc66a。現行の検証版のみの証拠であり、将来の正式版HTMLのハッシュではない。
- [既存受入レビュー](https://github.com/Shigey0705/exam-grader-public/blob/124141673975b7ae5e55b1847fc540284c86b37f/docs/ACCEPTANCE_REVIEW.md)、[R1監査](https://github.com/Shigey0705/exam-grader-public/blob/124141673975b7ae5e55b1847fc540284c86b37f/docs/R1_LICENSE_AUDIT.md)、[フォント原典](https://github.com/Shigey0705/exam-grader-public/blob/124141673975b7ae5e55b1847fc540284c86b37f/docs/R1_FONT_DATA.md)を再利用する。過去の失敗・中断runを合格証拠にしない。

## 所有者からの確認報告（独立照合ではない）
- 独自コードの著作権・権利帰属、学校の利用許可、実機検証記録：3項目とも確認済みとの所有者報告。独自コードにMITを採用する方針とPR AでのLICENSE追加を明示承認。著作権表示は公開アカウント名 Shigey0705 を用いる。第三者資産の権利は変更しない。
- PR #28実機：PDF初期値・配点初期値・学籍番号半角連番・PDF外枠・PDF出力の5項目合格。PR #29では3段表示の初期表示、連続採点、画面収容性、問題切替、保存復元の5項目合格との報告。改善6項目の受入として記録する。
- PR #29検証HTMLは所有者が生成・SHA-256照合・取得完了を報告。ThinkPad L14 Gen 5、Chrome、150%、1280×800/1240×760 CSS pxを設計基準とする。実際のOS/Chrome版、最終版の120人復元秒数・出力秒数・メモリ計測方法/数値、学校許可の範囲・文書は本PRでは取得していない。旧版の30秒/600MB報告を現行版の測定値に転用しない。個人情報・校内文書を公開しない。
- 確認報告は所有者の申告として区別し、第三者の法的・セキュリティレビュー完了やR承認とみなさない。

## ゲート別台帳
| Gate | 既存証拠 | 残る審査・最小補完 | 状態 |
|---|---|---|---|
| R1 | 185/185上流資産（CMap168、フォント14、通知3）、固定候補9、pdf-lib候補53/53、JSZip非縮小19/19正規化、圧縮15/15・通知目印14。MIT方針承認 | 全実同梱資産と通知の完全性、PDF.js外部6ソース、Liberation 1.07.4対応ソース真正性・提供方法、CP1252個別許諾、AFM等原本変換と通知保持、JSZip縮小版対応、独立レビュー | OPEN |
| R2 | qpdf JSON、pdfinfo -js、Popplerによる架空120人の独立構造・元画素・位置・得点検査。共通PDF拒否 | 検査範囲とストリーム本文等の限界の独立評価。未知の危険要素まで安全としない | OPEN |
| R3 | CSP、外部HTTP 0、暗号化・破損・巨大入力等拒否、特定デコーダ制限64/128 MiB、取消回帰 | 内包全依存のSBOM/公開脆弱性照合、pdf-lib #1773/#1777の到達性・軽減策、CPU/メモリ/取消の残存リスク評価。必要な場合だけ安全な架空回帰 | OPEN |
| R4 | 日本語埋込・非埋込、回転・CropBox/UserUnit複合、JPEGラスタ、ICC/JPX/JBIG2拒否 | 対応・非対応条件の最終確認。対応範囲外を保証しない | OPEN |
| R5 | 所有者実機合格報告、CIの画面収容性、架空120人負荷成功 | OS/Chrome版・120人性能の不足記録を補完し最終版で影響範囲確認。既存実機検証は再利用 | OPEN |
| R6 | 120件PDF/CSV/ZIP整合、本人照合、取消、JSON/ZIP復元、所有者の学校許可確認報告 | 端末・保存先・アクセス制御・同期・削除・手動保存運用の許可範囲、正式版での確認。暗号化/自動保存なしを明示 | OPEN |

## 外部ライセンス・セキュリティレビューの入力
- [MIT原文](https://opensource.org/license/mit)を独自コードに適用する。第三者通知はTHIRD_PARTY_NOTICES.mdとlicenses/を参照。
- [Liberation 1.7上流](https://github.com/liberationfonts/liberation-1.7-fonts)、[Debianソース候補](https://packages.debian.org/ja/source/bullseye/fonts-liberation)：1.07.4のSFDソース候補と旧GPL v2＋例外を確認。取得済み実バイト・署名・強いハッシュ・TTF対応関係は未確認。原典候補の存在を真正性の証明にしない。
- [Unicode Terms of Use](https://www.unicode.org/copyright.html)、[CP1252](https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/CP1252.TXT)：一般条件と個別条件の適用を独立確認する。Microsoft由来の変換済みデータへの許諾は未確定。
- PDF.js/JSZipの既存アドバイザリ評価は既存受入レビューを参照。固定版が特定の既知アドバイザリ対象外であることと網羅的安全性は別。 [pdf-lib #1773](https://github.com/Hopding/pdf-lib/issues/1773)、[#1777](https://github.com/Hopding/pdf-lib/issues/1777) は上流報告であり全経路への適用を確定していない。
- 最終レビューでは実同梱バイト単位の資産・版・ハッシュ・ライセンス・出所・脆弱性ID/対象範囲・判定根拠・残課題を記録し、レビュー者・対象SHA・日付・判断を明示する。未実施を合格扱いしない。実データや攻撃用ファイルは使用しない。

## 正式配布方針と後続
GitHub Releases無料配布、Windows Chrome、手動保存、Immutable Releases（設定未確認）、TERMS/PRIVACY/SECURITYを基本とする。第三者によるMIT上の権利を独自運用条件で制限しない。配布物には独自MIT全文、完全な第三者通知、必要な対応ソース、manifest、SHA256SUMSを含める設計とする。対応ソースの提供方法とライセンス義務は確定前に独立レビューを受ける。

PR Aは文書のみ。現行の架空データ専用表示、実行時の確認、HTML生成、採点・PDF出力・保存形式、依存・ワークフロー、release/control.json、RELEASE_GATE.mdは変更しない。次のPR Bでは現行pull_request監査の真正性照合・模擬公開・正式版の制御設計を別途承認後に扱う。正式版生成・書き込み権限・ロック解除・公開は別途明示承認。全RはOPEN。今回独立レビュー未実施、正式版未生成。

## R1/R3証拠補完
詳細と未完了事項は [R1_R3_FINAL_EVIDENCE.md](R1_R3_FINAL_EVIDENCE.md)。正式版生成・公開は未承認、全R OPEN・LOCKED。独立レビュー・対応ソース・縮小再現・網羅脆弱性評価は未完了。
