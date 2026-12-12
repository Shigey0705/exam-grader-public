# R1 フォントデータ・出所の証拠台帳（OPEN）
2026-12-11。配布承認・法的意見ではない。フォント本体やAFMデータをこのリポジトリに追加しない。

## pdf-libの標準14フォントの幅・文字コードデータ
固定上流 [Hopding/standard-fonts 41a6440267de5456042c7bcbac5ec65065e2ef69](https://github.com/Hopding/standard-fonts/tree/41a6440267de5456042c7bcbac5ec65065e2ef69) の package.json（blob b6567371ab8b94220f7238d66a74f18aa7f7bc13）は @pdf-lib/standard-fonts 1.0.0。READMEはafmのフォークであり、元コードのChristopher BrownのMIT通知を掲示する。LICENSE.md（blob 08fbc430175f5f53cec3cd5c34c1efbe3f8b8c00）はAndrew DillonのMIT。コードのMITだけでデータの条件を代表させない。

- [Core 14 AFMの原文条件](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/MustRead.html)（blob 6dada97b1f761948b988eefd0de6a6ad743eb3c4）を確認。著作権表示の保持、原文の添付、変更の明記、条件段落の保持が求められる。14 AFMの取得結果のBlobは一覧と一致し、それぞれのComment CopyrightとNoticeを確認した。
- [Symbol](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/encoding_metrics/symbol.txt)・[ZapfDingbats](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/encoding_metrics/zapfdingbats.txt) のヘッダはUnicode 1991–2011の著作権と通知保持条件を掲げる。[Win1252](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/encoding_metrics/win1252.txt) はMicrosoft由来のUnicodeマッピング（1998-04-15）で、同じ明示許諾文はヘッダにない。別途原典の許諾確認が必要。[Unicode利用条件](https://www.unicode.org/copyright.html) の一般条件と個別ファイル条件を混同しない。
- [AFM変換処理](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/scripts/fonts/parse.ts)（blob cabd83df0e8dd54061c9a2c5d1a7d0391fcbfa3c）はJSON化・deflate・base64化。[parseFontMetrics](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/scripts/fonts/parseFontMetrics.ts)（blob c3828fae495580cc7fc6b2471cd1b0a231e6db58）はComment/Noticeを読み込むが同一キーを上書きしうる。原著作権表示の完全な保持を実データで確認する。[Encoding変換処理](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/scripts/encodings/parse.ts)（blob 61e24550f62ce4a830c0a348ba6c722269d4dffe）は3種のマッピングを単一圧縮JSONへ変換する。[Font.ts](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/src/Font.ts) と [Encoding.ts](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/src/Encoding.ts) はこれらを参照する。生成された実データとの照合は未実施。
- 次回は固定tarball・実ソースマップ中の圧縮データを静的に抽出して照合し、原典の通知保持・変換内容・提供方法を確定する。取得元・正規化条件・ハッシュを明示し、未確認を合格扱いしない。必要な通知の組込みは別PR。今回HTML・ビルドは変更しない。

| 上流原本 | Git Blob SHA-1 |
|---|---|
| [font_metrics/Courier-Bold.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Courier-Bold.afm) | d25d776f5a7a8960ed0b0adb67dcc8f6160988bc |
| [font_metrics/Courier-BoldOblique.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Courier-BoldOblique.afm) | 9f365eeca6c6804b21cdf5f6a8cb82552384cd59 |
| [font_metrics/Courier-Oblique.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Courier-Oblique.afm) | acacb3dd5de878a133c8f896ed0708d2f9c409be |
| [font_metrics/Courier.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Courier.afm) | be84b6b9b00c20b8f9d45dcf03c0a923ffe8b050 |
| [font_metrics/Helvetica-Bold.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Helvetica-Bold.afm) | 0d410494a5490076d54639ac03ed64d30f1cedbf |
| [font_metrics/Helvetica-BoldOblique.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Helvetica-BoldOblique.afm) | 16845aecaef868d72f84e11ccfd8e4af8e03eafa |
| [font_metrics/Helvetica-Oblique.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Helvetica-Oblique.afm) | 57bf4721dc7bce86b448e073832830797ca047d0 |
| [font_metrics/Helvetica.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Helvetica.afm) | 9492d8fc4180cfe3f588d0fb680574260570d87c |
| [font_metrics/Symbol.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Symbol.afm) | 524cfb6f9fec38759862b6c68f2c304bdfc2ad01 |
| [font_metrics/Times-Bold.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Times-Bold.afm) | ee718a224f7827061af613ab2366e6729db77206 |
| [font_metrics/Times-BoldItalic.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Times-BoldItalic.afm) | 6da5178f90457f86d8234cf87385182167b8defc |
| [font_metrics/Times-Italic.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Times-Italic.afm) | 8de6e42de190fc4fff473dc39feef9bd388486e9 |
| [font_metrics/Times-Roman.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/Times-Roman.afm) | 268066935384e0b7e39cab88c69698ee7f3e13dc |
| [font_metrics/ZapfDingbats.afm](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/font_metrics/ZapfDingbats.afm) | dc5662e2cc77105d5abf471f2c4e14f27da403d8 |
| [encoding_metrics/symbol.txt](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/encoding_metrics/symbol.txt) | 78340eed0552e8550b72495927efdaab91472cb4 |
| [encoding_metrics/win1252.txt](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/encoding_metrics/win1252.txt) | 58a458972027a67a64e3e62b6d8af5f2b079dd46 |
| [encoding_metrics/zapfdingbats.txt](https://github.com/Hopding/standard-fonts/blob/41a6440267de5456042c7bcbac5ec65065e2ef69/encoding_metrics/zapfdingbats.txt) | ca93c694d39f9255ef29cc09794928b0ccbe8ccc |

## Liberation Sans 1.07.4
[上流README](https://github.com/liberationfonts/liberation-1.7-fonts) はTTF配布物とSFD対応ソースを別に案内する。[Debian Sources 1:1.07.4-11](https://sources.debian.org/src/fonts-liberation/1:1.07.4-11/) の [src一覧](https://sources.debian.org/src/fonts-liberation/1:1.07.4-11/src) ではSans Regular/Bold/Italic/BoldItalicのSFD 4件を確認した。Makefile、scripts、COPYING、License.txtも一覧に存在し、[Makefile](https://sources.debian.org/src/fonts-liberation/1:1.07.4-11/Makefile) はFontForgeによるTTF生成を指定する。ただしDebian展開済みソースは上流の未改変原本との同一性を保証しない。ソースtarballおよび署名・強いハッシュの取得と照合は未実施（.dscは今回取得できず）。再ビルドによる対応関係、GPL v2とフォント例外の適用・対応ソース提供の独立レビューが残る。実ファイル・フォント・生成物は追加しない。

## JSZip
監査48792508409では上流非縮小版における候補4種19モジュールが前後空白・既知ラッパー除去後に一致。縮小版Git Blobも固定値に一致した。[Gruntfile.js v3.10.1](https://github.com/Stuk/jszip/blob/v3.10.1/Gruntfile.js)（blob 9f1b1b885ffa91c453194db358615ada4c1496e2）はbrowserify後にuglifyでdist/jszip.jsからdist/jszip.min.jsを生成する設定を持つ。非縮小版から実縮小版への再現性は未検証。ビルド工具の固定・安全な隔離・結果照合を別途検討する。

全RゲートOPEN、LOCKED。正式配布不可。

## 追加原典調査（2026-12-12）
- [CP1252原典](https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/CP1252.TXT) はUnicode 2.0・表2.01・1998-04-15、個別許諾の文言なし。[掲載ディレクトリ](https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WINDOWS/) は全内容がUnicode利用条件に従うと記載。[現行利用条件](https://www.unicode.org/copyright.html) は個別条件がなければUnicodeデータ/ソフトにUnicode License v3を適用すると記載する。適用可能性を支持する証拠だが、Microsoft由来の当該表、1998年版と固定上流変換物の再配布条件を独立レビューなしに確定しない。
- [Cygwin旧版ミラー](https://www.sourceware.org/pub/cygwin-archive/20221123/noarch/release/liberation-fonts/) に1.07.4-1-src.tar.xzとsha512.sumが掲載されていることを確認。sha512.sum本文とDebian 1.07.4-11.dscは取得できず、原本バイト・署名・TTF対応関係は未検証。既存のDebian/上流候補に追加するのみ。R1 OPEN。
