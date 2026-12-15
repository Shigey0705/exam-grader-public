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

## 本番配布機構の休止実装（2026-12-15、LOCKED）
基準 PR #33 merge d4091c8a315b93ecfbd4ecccd27c288740331643、Run 49446830961、preview HTML SHA-256 ef3ba8ec6841eb1fbc7027057ab347325cd6f086b29eeffcc777ca145597ca9c。既存363件・16工程の合格は基準版の証拠。学校運用3項目の所有者確認を再利用。R1〜R6はOPEN、独立ライセンス/セキュリティ審査、Liberation対応ソース実物、Windows最終不足記録は未完了。正式公開/ロック解除/実データは禁止。
- release-package.mjs: 固定9 payload（HTML、MIT LICENSE、第三者通知、Liberation orig/dsc/debian tar、TERMS/PRIVACY/SECURITY）、manifest.json、SHA256SUMS.txtの計11 asset。各バイト・サイズ・SHA-256・集合を照合。3対応ソースは取得済み証拠のSHA-256に固定。正式package入口は既存assertPublicationAllowedで入力に触れる前に拒否する。形状検査や呼出側のexpected値だけでは承認にならない。完全通知・全資産/依存台帳と各hashを実承認情報へ結合する処理は別承認の有効化条件。
- pdf-spike-build.mjs: releaseモードを休止導入。既存の無条件拒否を依存アクセスより先に呼ぶ。解除後の設計上はpreviewと同一の依存・採点コード・CSP計算で、固定アンカー3箇所のHTML文言と2箇所のJS文言のみをビルド段階で変更（従来の確認checkboxのID・判定と架空デモは維持）。既存preview/spike出力式を保持。正式候補の表示・利用条件・通知の最終確認と新しいハッシュを別途承認前に取得する必要がある。今回は実HTML生成なし。正式候補の生成承認と配布承認を分離し、未承認候補の公開は不可。
- release-publish.mjs: 休止中のREST adapterと同じ順序のメモリ内模擬取引。preflight→固定sourceへのタグ新規確保→draft→11 asset新規upload→集合・size・digest照合→タグ・承認・main/Immutable再確認→publish→immutable/タグ/全asset再照合→公開downloadバイトhash。書込み前に既存無条件拒否を呼ぶ。公開APIは実行していない。既存版上書き・削除・自動再試行なし。途中失敗時は停止し、残留タグ/下書きは所有者が個別処理。API応答が不明なら成功扱いしない。公開後検証失敗は公開済みの可能性があり、公開がなかったとは扱わない。競合する管理者の手動操作まで技術的に防げない。
- release-publish.yml: manual、標準runner、contents:read、所有者/main/初回、固定checkout、5分、確認既定false。架空単体検証だけで正式build/書込み/公開/Environment作成/secret登録なし。既存統合workflow・既存release-preflight-locked.ymlは変更しない。新workflowを起動する許可は今回含まれない。実際の書込みjob、Environment承認、実承認・全hash・CI真正性を検証する有効化処理は別承認まで未接続。ロック解除のためassertPublicationAllowedを単純に削除・無条件許可することは禁止。
- GitHub公式RESTのImmutable設定確認 GET /repos/{owner}/{repo}/immutable-releases はAdministration:readを要求する（https://docs.github.com/en/rest/repos/repos?apiVersion=2026-03-10）。通常のGITHUB_TOKENだけでこの権限が成立するとは限らない。adapterは管理者読取り資格情報をGETにだけ分離可能、403/404は停止。追加資格情報・有料登録・設定変更は行っていない。無料で利用できる所有者確認・管理者読取り手段とEnvironmentの承認設定を有効化時に確定する。https://docs.github.com/en/rest/releases/releases のdraft/digest/immutable仕様を参照。実API書込み、download、権限・設定は未検証。
- 既存release-evidenceのmain=sourceCommit/所有者read-only資格情報条件を変更していない。正式版では承認記録commitと固定生成元を分離するため、その証拠の再利用と正式候補検証の結合を別途行う。既存preview hashを正式版hashと同一と扱わない。
- Node22.16.0で新規18件の架空単体試験合格。最初はpackage引数の分解が拒否前に走るテストが失敗したため、拒否を先に移して開発単体を再実行した（Actions再試行ではない）。実依存、正式版、CI、書込みAPI、独立審査は未実行。採点機能、実行時依存、既存workflow、control、ゲート、公開設定を変更しない。マージ・正式版生成・公開・ロック解除は別途承認まで禁止。

## 二段階認可・production接続の準備（2026-12-15、LOCKED）
- 基準: PR #34 e69c5df59cbfe74d4d6b53a0c41cb06c457df517、Run 49450919966、381/381・16/16成功、preview SHA-256 ef3ba8ec6841eb1fbc7027057ab347325cd6f086b29eeffcc777ca145597ca9c。学校運用3項目、production/main限定・所有者reviewer・管理者回避禁止・Immutable有効は所有者確認（管理API独立照合未実施）。Liberation 3実物は所有者提出・受入承認、固定SHA-256一致。公開用アーカイブはコミットしない。独立審査、Windows不足記録、全R明示承認は未完了。
- release-policy: 生成専用assertGenerationAllowedを独立追加し、既存ビルドのrelease入口だけに接続。生成・公開とも無条件拒否。既存preview/spike分岐・公開拒否・control・全R・採点機能・依存・統合workflowを維持。
- release-authorization: 将来の2種類の正規JSONを検査する純粋関数。生成記録は purpose GENERATE_CANDIDATE、既存approval形式（ここでhtmlSha256はpreview）、全Rのコミット固定審査文書参照とSHA-256。所有者マージPR・親/Head/tree・記録blob・基準監査receiptを照合。公開記録は purpose PUBLISH_CANDIDATE、別PR・後の承認時刻、生成記録SHA/commit、別候補run、候補HTMLと全9payload SHA-256を固定。R条件の変更は生成記録からやり直す。固定3ソースhash、実payload照合には既存inventoryを使用。manifest/checksumsの生成・照合は既存release-packageを再利用予定。生成記録PRは固定sourceの直後、公開記録PRは生成記録の直後を要求し、介在変更を拒否する。いずれも正常形状でもBLOCKEDのみ返す。実承認記録を作成しない。
- これらは受領したAPI proof、審査文書bytes、既存監査receipt、候補receiptの整合性検査であり、API輸送の真正性、審査内容、承認の実在を単独で証明しない。実際のreadOnlyEvidenceの取得時点はsourceがmainの時点とし、以後の証拠の真正性・変更なしの確認、候補runの実API照合、承認済み全hashから実package/公開adapterへ安全に受渡す経路は有効化承認時に接続する。caller入力だけで許可することは禁止。生成/公開の権限付与、正式候補生成、候補ハッシュ確定、公開は今回の対象外。
- release-publish.yml: 既存manual/read-only/初回/所有者/main/5分/固定checkoutのまま、locked-checkにproduction Environmentを指定し、新旧配布管理単体を実行する形に変更。今は実行しない。書込みjob、contents:write、秘密情報、外部公開を追加しない。実際のEnvironment承認・Immutable/API権限・公開専用jobは別途承認後の有効化時に実在確認する。
- ローカルNode22.16.0、架空の新規19件＋既存18件=37/37合格。正式候補生成・実API・Actions・全体統合監査は未実施。今回の変更は準備であり正式認可ではない。マージ・ロック解除・正式版生成・公開・再試行・追加Colab・Codex・有料登録・実生徒データ禁止。

## 最終自動配布実装（承認3段階・通常LOCKED）
第1回承認は実装PRだけ。既存PR #35（e599563f2f920ed04c560458d326dba0300b156a、Run 49455780204、400/400・16/16、preview SHA-256 ef3ba8ec6841eb1fbc7027057ab347325cd6f086b29eeffcc777ca145597ca9c）を基準とする。control.json、全R OPEN、通常CLIの正式版拒否、統合workflow、採点機能と依存は変更しない。

追加の承認記録用PRを廃止し、同一の最終マージ済みPRに所有者が投稿する未編集の正規JSONコメントを段階別の明示承認記録とする。これは従前のPR #35の別承認PR方式を置き換える実行経路であり、旧純粋検査は互換性のため残す。コメントは実GitHub APIから取得し、投稿者・所属PR・未編集・内容・日時、main固定SHA、所有者マージ、初回run、既存監査全ジョブ/ステップ/ログ/Artifact 0を確認する。コメント形状だけでは認可しない。認可は実行内の能力に限定し、永続的なロック解除を行わない。
- 第2回承認後、最終PRのマージ・初回自動統合監査が合格し、独立審査とWindows不足記録を受理した場合だけ、候補生成コメントを投稿する。候補ジョブはread-only。固定previewを再現し、既存hash一致・同梱inventoryを確認し、文言とCSPハッシュだけを確定変換する。既存デモの対象確認を1回行い、固定3対応ソースの実物hashと全9payload hashを記録し、一時ファイルを消去。HTML/配布物/秘密/実データをArtifact・ログへ出さない。正式候補は未公開で、実機不足記録は同一preview hashの既存実機で補う。最新previewが手元にない場合は許可されたローカル生成が必要（Colab追加禁止）。
- 独立審査は実在する審査担当者がR1/R2/R3、Liberation対応ソース提供・Win1252許諾/通知・JSZip再現省略可否・PDF.js外部依存/脆弱性・残存リスクを判断する。R4〜R6の既存証拠を再利用。別GitHubアカウントの審査コメント、または実際に受領した独立審査報告書のSHA-256付き所有者記録を使用する。後者は所有者による外部審査の申告で、APIは審査者の身元・専門性・法的正しさを保証しない。実際の審査なしに記録を作ってはならない。Windows記録はOS/Chrome実版・120人の復元/出力秒数・ピークMiB・実用viewport・マウス・所有者受入。学校運用3項目は確認済み。個人情報をコメントしない。
- 第3回承認後だけ、候補run/receipt digestを結合した別の公開コメントを投稿する。productionの既存保護ルールを通過し、GitHub APIの実際のownerによる環境承認履歴とImmutable設定enabled:trueを照合する。環境の画面上のReview deploymentsは第3回承認のGitHub側実行操作で、独立審査を代替しない。Immutable GETにはAdministration:readが必要。通常GITHUB_TOKENで取得不能なら公開前停止。必要なら別途明示許可されたリポジトリ限定・短命・Administration:read資格情報をproductionのRELEASE_ADMIN_READ_TOKENへ登録する（今回登録なし、トークンをチャット/PRに載せない）。設定変更・資格情報登録は今回行わない。
- 公開ジョブだけcontents:write。候補と同じ固定入力から再生成し全9バイトhash一致、manifest v4とSHA256SUMSの計11assetを生成。既存の原子的タグ確保・draft・全asset size/digest・再認可・immutable publish・匿名取得hash照合を再利用する。自動再試行なし、上書き・削除なし。失敗時は停止。公開後検証失敗なら公開済みの可能性を明示する。公開されているソースや管理者手動操作を技術的に完全拘束するものではない。
- 受入記録用の正規JSONは scripts/release-live-checks.mjs の厳密な形式。先頭マーカーは EXAM_GRADER_REVIEW_V1 または EXAM_GRADER_RELEASE_V1（半角空白に続くコンパクトJSON）。候補/公開はstageを最初のキーとする。記録は必要な証拠が揃った後、各承認段階で作成する。現時点で実承認・正式候補・公開物は作成しない。
- 実行経路には scripts/release-live-{checks,auth,run}.mjs、release-publish.mjs、release-publish.yml を使用する。追加の準備用PR・重複監査を設けない。未確認の実行結果は成功扱いしない。

## 受入記録の簡素化（所有者指示・最終限定修正）
2026-12-15 所有者は独立審査・Windows実機確認の双方の合格を報告し、詳細報告書・実測値を自動配布の必須入力から削除するよう指示した。上記PR #36の詳細証拠登録条件をこの節で置き換える。実際の独立審査・実機試験そのもの、ライセンス義務、安全性判断を免除する意味ではない。所有者の確認を受入証拠とし、未取得の第三者資料、OS/Chrome版、時間、メモリ等を推測・捏造しない。機械による独立確認と所有者報告を区別する。候補生成コメントは既存stage/version/sourceCommit/validationRunId/previewSha256/gates/schoolConfirmed/independentReviewAcceptedにwindowsAccepted:trueを含む正規JSON。別審査コメントID、報告書SHA-256、Windows測定値の登録は不要。候補receiptはgenerationSha256で所有者の受入記録を固定し、全9payload hash等を維持。manifest v5にはOWNER_REPORTEDの受入区分を明記する。既存の公開承認、production、Immutable設定確認、固定SHA、全統合監査、対応ソース・通知、全ファイルhash、LOCKED、停止条件を変更しない。追加実機試験・独立審査の反復・追加承認を要求しない。今回の限定修正は既にマージ済みのPR #36への必要最小限の訂正で、採点機能や依存を変更しない。

## 候補生成の認可エラー限定修正
Run 49462249121 (attempt 1) は Release stopped: merged PR で停止、公開・Artifact 0。接続機能のGET /pulls/37ではnumber/merged/merged_by/merge_commit_sha/base/headの全条件が一致。失敗時のrunner内API応答本文は未記録で不一致フィールドは特定不能。公開PRの取得だけを認証なしの固定GitHub REST 2022-11-28 GETへ変更し、同一の所有者・マージ・固定SHA・両repo条件を個別検査する（closedも明示確認）。認証済みrun・コメント・main・監査・公開認可・production・immutable・ハッシュの検査は維持。認可を迂回せず、部分応答・不一致は停止、API再試行なし。追加修正PRは今回1件、修正後の初回実行のみ、既存第3回承認を維持。採点・依存・公開設定・ロックに変更なし。
