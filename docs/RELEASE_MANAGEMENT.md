# Releases 管理仕様（STEP 5-4 / LOCKED）

公開ソースと統合HTMLの配布は別承認。GitHub Releases方式を採用するが、R1〜R6は全項目OPENであり、正式版生成、未承認HTMLの公開、実データ使用は禁止。Codespaces・有料登録・Codexを使用しない。

## 現段階の制御
- release/control.json は schemaVersion:1、lock:LOCKED、approval:null のみを受理する。
- scripts/release-policy.mjs の validateApproval は形式検査のみ。証拠の存在、内容、真正性、本人の承認を証明しない。テストの承認済みフィクスチャは架空で、参照先の実際の承認を意味しない。
- assertPublicationAllowed は入力にかかわらず常に例外。公開用API、書き込み権限、タグ、リリース、アップロード処理は導入しない。既存ビルドの正式版拒否・読み取り専用ワークフローも維持する。
- JSONパース失敗・ファイル欠落・未知キー・未知スキーマ・ロック変更は拒否。重複JSONキーの厳格な生データ検出は将来の公開実装の必須条件。
- 管理者による手動操作やコード改変を技術的に防止するものではない。

## 将来の承認情報（形式のみ）
version（vYYYY.MM.DD.N、JST日付）、sourceCommit（40桁小文字hex）、htmlSha256（64桁小文字hex）、validationRunId（正の整数文字列）、gates（R1〜R6すべてAPPROVED、各1〜20件の重複しない証拠参照）、approval（approvedBy、approvedAt UTC、承認PR参照）。証拠は当リポジトリのPR・Actions実行・コミット固定docs参照に限定。公開承認前に実在・内容・対象SHA・本人承認を独立照合する。証拠に個人情報や秘密情報を記録しない。

## 後続工程
- manifest、SHA256SUMS、通知ファイル、バージョン衝突拒否。生成元SHAと承認記録のコミットSHAを区別し、自己参照を避ける。
- 再現ビルドと承認済みHTMLハッシュの照合、成功した検証実行の真正性検査。
- 読み取り専用検証と公開専用権限の分離。最初は外部書き込みを伴わない模擬処理。公開承認とロック解除は別PR、別途明示承認。公開用Environmentと変更不能リリースの設定・利用条件は後続工程で検証。
- 公開成功後のダウンロード照合、旧版とバックアップ互換性確認。途中失敗は停止し、自動再試行・上書きは禁止。
- 公開前の未承認HTMLはランナー内のみで生成・削除。Artifacts、Releases、Pages、Gitコミット、ログへ保存・公開しない。

## PR #4: ロック中の候補メタデータ
- nextVersion は明示UTC時刻をJST日付に変換し、その日の既存連番の最大値+1を返す。assertUnusedVersion は提示された既存バージョンとの衝突を拒否する。実際のタグ・draftを含むReleases全件取得と公開直前の再照合、競合防止は後続工程。現在は予約・タグ作成を行わない。
- buildCandidate はロック状態を確認し、明示されたソースSHA、検証Run ID、期待するHTML SHA-256、バージョンを形式検査。実バイトのSHA-256が期待値と異なる場合は拒否。通知ファイルも空を拒否しハッシュ・バイト数を記録する。
- 出力はメモリ内のmanifestBytesとsumsのみ。候補manifestは status:LOCKED_CANDIDATE、schemaVersion:1。固定の3依存バージョンを記載。承認済み状態・公開日時・公開Run IDは捏造せず、正式manifestの承認項目、依存の完全な棚卸し、実在性は後続で検証する。
- SHA256SUMS.txt は index.html / manifest.json / THIRD_PARTY_NOTICES.txt の順に固定名とSHA-256を記録。自身のハッシュは含めない。verifyCandidate は入力から再構成し、manifestとチェックサムのバイト完全一致を要求。外部JSONの再解釈はしない。
- この関数は真正性・公開許可・通知内容の適法性・実際のHTML形式を証明しない。GitHub API、ファイル書き込み、ネットワーク、タグや公開処理を持たない。テストは架空バイトのみ。既存の公開拒否を維持する。
