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

## PR #5: 模擬公開前検証（外部書き込みなし）
- release/control.json の実バイトを固定の正規表現形式ではなく正規化済みJSONのバイト列と完全照合する。現在のLOCKED・approval:null以外、重複キー、空白違いも拒否。一般の承認JSONを解析する機能ではない。
- simulateRelease は明示的にSIMULATEDと標識されたメモリ内入力のみ扱う。候補HTML、通知、manifest、チェックサムを再照合。模擬実行のリポジトリ、ワークフローパス、main、ソースSHA、実行ID、所有者、初回試行、完了・成功、HTMLハッシュ、Artifacts 0、必須ジョブ・検証ステップの成功を検査。
- 2回分の模擬タグ・リリース一覧を照合し、一覧不完全・重複・不正形式・バージョン衝突・main変更・一覧変化を拒否する。未知のタグ形式も保守的に拒否。タグとリリースで同一バージョンを共有することは許容。
- すべての模擬検証が成功しても実際の公開拒否関数を呼び、所定の拒否を確認した場合に限り SIMULATION_BLOCKED / LOCKED を返す。公開成功とは扱わない。公開API、書き込み権限、ネットワーク、ファイル保存、タグ作成、公開処理は存在しない。
- 模擬入力のcompleteやsuccessは真正性・承認・GitHubの実在情報を証明しない。実APIのページング、runログのハッシュ証拠の取得と真正性検証、独立承認、原子的な競合防止、正式manifest、再現ビルド、公開用Environment設定は後続工程。現段階の試験をR1〜R6の承認としない。

## PR #6: 公開専用ワークフローの模擬検証版
- release-preflight-locked.yml は手動起動のみ。対象公開リポジトリ、main、所有者、起動者、初回試行をジョブ条件で確認。明示的なシミュレーション確認入力は既定false、trueでなければcheckout前に失敗する。条件不一致によるジョブskippedは合格ではない。
- 無料標準Ubuntuランナー、contents:read、5分制限、固定checkout、認証情報の永続化なし。管理用単体テストのみ実行。HTML生成・公開、タグ、Releases、Artifacts、キャッシュ、デプロイ、書き込み権限、公開用Environmentは導入しない。
- テストはレビュー済みワークフローのSHA-256を固定し、ワークフロー変更15種の検出と実際のLOCKED設定・無条件公開拒否を確認。これはレビュー後の変更検知であり、ワークフローとテストの同時改変を防ぐ独立したセキュリティ境界ではない。ワークフロー編集時は差分の独立レビューとハッシュ更新を必要とする。
- ローカルNode.js 22の管理用テスト109件、YAML構造の静的検査を実施。GitHub Actions上の実行は別途承認後。実行結果では対象SHA、run_attempt、ジョブおよびステップの成功、Artifacts/Releases 0を確認する。失敗・skip・不一致時は停止し再試行しない。
- 既存manual-validation.ymlと正式配布条件は変更しない。実HTMLの再現ビルド、実APIからの証拠の真正性、公開用Environment・独立承認・書き込み権限・実際の公開処理は後続工程。R1〜R6はOPENのまま。

## PR B：現行監査対応・読み取り専用証拠照合（LOCKED）
- pull_request closed/mergedに対応。PR Headと実マージSHAを区別し、同一repo・main・所有者マージ・初回run・単一親/base・Head/tree一致・両ジョブのcheckoutと環境SHA・全16ステップ・Artifacts 0・HTML SHA-256とR1_SAFE_SUMMARY・3スイートと120人独立検査の固定出力を照合。runのpull_requestsが空でも他の証拠で照合する。単一親/tree一致はマージ手法の完全証明ではない。旧手動runは現行候補として拒否。
- scripts/release-evidence.mjsは固定GitHub API GET限定、ページ/応答上限、20秒/要求、自動再試行なし。限定された署名ログURLへ認証ヘッダを転送しない。既存の所有者読み取り専用資格情報が必要。資格情報の実権限・ドラフト可視性は別途確認。タグ・リリース一覧とmainの前後照合を行うが、公開時の原子的競合防止は後続。今回資格情報を登録せず、実API輸送は未実行。
- readOnlyEvidenceはEVIDENCE_CHECKED_BLOCKEDのみ返す。模擬SIMULATION_BLOCKEDとは区別。実在情報は独立審査・明示承認を証明しない。各Rの承認証拠の真正性・内容の確認は後続。正規バイトによるロック・承認JSONの重複キー/非正規形式拒否を追加し、無条件公開拒否を維持。
- 候補manifest v2はファイル集合・ハッシュ・サイズ、licenseAuditComplete:false、publicationAuthorized:false、未確定LICENSE/対応ソースを明示。既存チェックサム再利用。正式manifest・正式版生成・完全配布物・Immutable Releases設定・公開用Environment・書き込み権限は別承認。全R OPEN、LOCKED、既存workflow不変。
