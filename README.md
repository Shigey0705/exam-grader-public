# exam-grader-public
高校の定期考査向け問題別採点アプリのソース開発用リポジトリ。架空データ専用の未承認開発版。正式配布・実際の生徒データの使用は禁止。

- 分割ソースが唯一の正本。生成物は単一のオフラインHTML。未承認のHTML・ZIP・成果物を公開しない。
- 実答案・名簿・成績・秘密情報をコミット、Issue、PR、ログ、AIに入力しない。
- 開発はChatGPT中心、Codex不使用、追加課金禁止。明示承認済みPRをmainへSquash mergeすると、統合監査を初回のみ自動実行する（個別起動承認不要）。失敗・skip・不一致時は停止。正式配布・その他のActionsは別途承認。
- Node.js 22以上で `node --test tests/*.test.mjs`。実行は承認された環境のみ。学校PCでHTMLを使用する際はNode.js不要。
- [仕様](SPEC.md)・[開発ルール](AGENTS.md)・[ファイルマップ](FILE_MAP.md)・[正式配布条件](docs/RELEASE_GATE.md)・[外部ライブラリ通知](THIRD_PARTY_NOTICES.md)・[操作マニュアル](docs/USER_GUIDE.md)・[ビルド管理](DEPLOYMENT.md)。
- docs内の機能別STEP文書は当時の設計記録であり、現在の未実装項目を示すものではない。
- 独自ソースに追加のオープンソースライセンスを付与していない。外部資産には各権利者のライセンスが適用される。
