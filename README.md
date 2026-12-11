# RYO STUDIO — Movie Portfolio

映像クリエイター Ryo のポートフォリオサイト。
公開URL: https://ryominami.github.io/Movie-portfolio/

## v11「ONE NIGHT AT RYO STUDIO」の構成

ページ全体を「映画館での一夜」に通した版。v10 の 3D 試写室はそのまま使う。足したのは `v11/` の 3 ファイルだけ (ビルドなし)。

- `v11/v11.css` はインライン `<style>` の後に読み込む (インライン CSS に勝たせるため)。`v11/title.js` がヒーロー、`v11/site.js` が全体の仕掛け
- 流れ: フィルムリーダー (3-2-1・タブごとに 1 回) → タイトル → 3D 試写室 → NOW SHOWING → FILM JOURNEY → INTERMISSION → ロビー (ABOUT / FEATURED / ALL WORKS) → TROPHY ROOM (受賞歴) → BOX OFFICE (サービス / 制作の流れ / 料金 / FAQ) → END CREDITS (CONTACT)
- ヒーロー: 「RYO STUDIO」の 9 文字 = 9 作品。1 本のリール `videos/hero-reel.mp4` (2.5 秒 × 9。スマホは `hero-reel-s.mp4`) を文字の形に抜く。文字と作品の対応・開き先は `index.html` の `<script type="application/json" id="titleReel">` (`yt` = ライトボックス / `premiere` = 3D 試写室 / `journey` = FILM JOURNEY)。リールを作り直す時は並び順と 2.5 秒刻みをこの JSON に合わせる
- 受賞歴: 月桂冠は `a.trophy-item[data-video]` (YouTube ID)。縦型の作品は `data-orientation="portrait"`
- 料金: チケット (`.pricing-card.tkt`)。価格・特徴の文言と `data-lang-key` は v10 から変えていない。「このプランで相談する」を押すと CONTACT に選んだプラン名が出て、相談文のひな形をコピーできる
- 遊び: ABOUT のカチンコ (押すと鳴って TAKE が増える) / フッター小書きの「フク」を押すか、キーボードで f,u,k,u と打つと案内猫が横切る / タブを離れるとタイトルが「休憩中です」になる
- 英語: v11 で足した文言は `data-en` 属性 (切替は `premiere/screening.js`)。既存の `data-lang-key` はそのまま
- `prefers-reduced-motion` ではリーダー・ピン留め・傾き・クレジットの自動スクロールを止める。スマホ (820px 以下) のヒーローはピン留めなし
- `PORTFOLIO:WORKS:INSERT` / `PORTFOLIO:MORE:INSERT` のマーカーと作品カードの形式は変えていない (`video-portfolio-publisher` がそのまま使える)

## v10 の上映データ (動画を足す・公開する)

- 作品と再生順は `index.html` の `<script type="application/json" id="premiereData">`。1 作品 = `reel` の配列で、複数あれば順に上映し、終わるたびに 5 秒のカウントダウンで次へ進む (ティザー → 本編)
- 各項目の `yt` に YouTube の動画 ID (11 文字) を入れると公開サイトで再生される。**空のままだと公開サイトでは「COMING SOON」カードになる** (存在しないファイルを読みに行かない)
- `local` は `localhost` で開いた時だけ使う試写用のパス (`_local/` は git に入れない。`.git/info/exclude` で除外)
- 開く側は `data-premiere="<作品キー>"` と任意の `data-premiere-start="<何本目から>"` を付けるだけ (ボタン・カード・3D 内のスクリーンとポスター)
- 3D は `premiere/room.js` (three.js を CDN から、セクションが近づいた時だけ読み込む)。WebGL 不可・CDN 不達・`prefers-reduced-motion` ではポスターの静止表示に落ちる
- スクリーンのループ `videos/premiere-loop.mp4` は無音 25 秒・960×432。ポスターは `images/premiere-uncalculated.webp` と `images/now-*.webp`

## バージョン構成

| 版 | 場所 | 内容 |
|---|---|---|
| **v11 (作業中・ブランチ `v10/screening-room-3d`)** | `index.html` + `premiere/` + `v11/` | 「ONE NIGHT AT RYO STUDIO」— ページ全体を映画館での一夜に通した版。フィルムリーダー → 9 文字 = 9 作品のタイトル → 3D 試写室 → ロビー → TROPHY ROOM → BOX OFFICE (チケット型の料金) → END CREDITS。v10 の全機能を保持 |
| **v10 (v11 の土台)** | `index.html` + `premiere/` | 「3D 試写室」— ヒーロー直後に three.js の試写室 (`#premiere`)。スクロールでロビー→扉→通路→着席→スクリーンへ。スクリーンで『THE UNCALCULATED ― 空欄のままで ―』のループを流し、上映プレーヤーがティザー→本編を続けて再生する。直後に最新作の「NOW SHOWING」(`#nowshowing`)。着席中は来場者が映写技師になる: フィルムストリップをドラッグ (‹ › / 矢印キー / タップ) してリールを掛け替えると、リーダーのカウントダウンを挟んでスクリーンの作品が替わる (`premiereData.order` の順)。タイムコード表示、映写機の音 (`SOUND`・既定 OFF・WebAudio 合成で音源ファイルなし)、NOW SHOWING のカードはホバーで映像が回る (`data-loop`) |
| **v8** | `index.html` / git tag `v8` | 「FILM JOURNEY」— スクロール連動シーク映像章 (受賞作6章リール25s・scrollytelling)。v7の全機能保持 |
| **v7 (保存)** | `v7.html` / git tag `v7` | 「深度と遊び心」— 4ペルソナ監査を反映した v6 強化版。本物の遠近カメラ (hero perspective+translateZ)・カーソル連動光源/グレア・見出しの奥行き登場・フィルムスプロケット付きマーキー・フクをつつくと「にゃ」・スクロール映写リール・紙グレイン+金箔スイープ・focus-visible・FAQ 2列。lightbox不可視バグ修正済 |
| **v6 (保存)** | git tag `v6` | 「クリームの上映サロン」— v5 の生成りクリーム転調。--paper #F5F1E8 基調・墨インク・濃ゴールド、contact のみエスプレッソ暗転+lightbox はダーク維持 (上映=暗転の演出)。構造/キャラ/機能は v5 と同一 |
| **v5 (保存)** | git tag `v5` | 「案内猫の試写室」— v3の情緒 × v4の3Dカード × 対話ヒーローの融合 (黒×ゴールドのダーク版)。オリジナル3Dキャラ「案内猫フク」(GPT Image 2生成・images/usher-cat*.png) がカードデッキ上で迎え、ブラー導入+タイプライター挨拶+ピルボタン。章漢字透かし復活、Shippori Mincho追加 |
| **v4 (保存)** | `v4.html` / git tag `v4` | 「CARD DECK」— 黒基調3Dカードデザイン (浮遊カードデッキヒーロー+筆記体透かし+作品フリップカード+スティッキー積層FEATURED+白セクション帯)。Kanit+Zen Kaku Gothic New、GSAP+ScrollTrigger のみ (Lenis廃止) |
| **v3 (保存)** | `v3.html` / git tag `v3` | 「試写室」— WebGLヒーロー(生きた映写)+作品フリップブック+章漢字透かし+高級化リファイン |
| **v2 (保存)** | git tag `v2` | 「映写機の光」モーション層 (GSAP + ScrollTrigger + Lenis) |
| **v1 (保存)** | `v1.html` / git tag `v1` | film-festival award-winner concept (モーション追加前) |

保存版はそのまま閲覧可能:
- v7: https://ryominami.github.io/Movie-portfolio/v7.html
- v4: https://ryominami.github.io/Movie-portfolio/v4.html
- v3: https://ryominami.github.io/Movie-portfolio/v3.html
- v1: https://ryominami.github.io/Movie-portfolio/v1.html

## 別の版に切り替える方法 (どちらか1つ)

```bash
# 方法A: タグから復元 (v1 / v2 / v3 / v4 / v5)
git checkout v4 -- index.html   # v4 に切り替える例
git commit -m "switch: to v4"
git push

# 方法B: 保存ファイルから復元
cp v4.html index.html           # v3 なら cp v3.html index.html
git commit -am "switch: to v4"
git push
# ※ v5 に戻すときは images/usher-cat*.png が必要 (リポジトリに同梱済み)
```

## v4 の構成

- 単一ファイル構成 (ビルド不要、GitHub Pages 直配信)。CSS は `<style id="v4-style">`、JS は `<script id="v4-engine">` に隔離
- CDN: GSAP 3.12.5 + ScrollTrigger のみ。**CDN不達時は静的サイトとして完全動作** (`html.motion-ok` ゲート)
- フリップカード: 自動公開レールのカードマークアップ (`.work-card` = thumbnail+info の2子構造) をそのまま表/裏として再解釈 — レール (`portfolio_publish.py`) 側の変更ゼロ
- 自動公開アンカーは維持: `PORTFOLIO:WORKS:INSERT` (works-grid 末尾) / `PORTFOLIO:MORE:INSERT` (more-works-grid 末尾)。**消すと自動挿入が停止する**
- 日英バイリンガル (translations 辞書 + `#langToggle` + localStorage) は v3 から完全引き継ぎ
- `prefers-reduced-motion` 完全対応 (アニメ停止・全コンテンツ即時表示)、モバイル 320px〜4K レスポンシブ

## 検収 (v4 デプロイ前に実施済)

- 機械: INSERT アンカー各1・data-video 一意・受賞11/料金3/FAQ6 全文一致・メール掲載0
- ブラウザ4パス: desktop 1440 / mobile 390 / prefers-reduced-motion / CDN断 — 20項目 PASS
