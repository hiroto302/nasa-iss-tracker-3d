# ISS Tracker 3D - Real-time International Space Station Visualization

Three.js を使用した、国際宇宙ステーション（ISS）のリアルタイム3D地球追跡ビジュアライゼーション。

![ISS Tracker Screenshot](https://github.com/hiroto302/nasa-iss-tracker-3d/raw/main/docs/screenshot.png)

## Features

- **3D Earth Globe** - NASA Blue Marble テクスチャを使用したリアルな地球
- **ISS リアルタイム追跡** - 5秒ごとに更新される ISS の現在位置（赤いドット）
- **軌道トレイル** - ISS の過去の位置を線と点で表示、フェードアウト効果付き
- **Fresnel 大気シェーダー** - 太陽方向を考慮したリアルな大気の縁取り（内側 + 外側ハロー）
- **Bloom ポストプロセス** - UnrealBloom による柔らかな発光効果
- **乗組員情報** - ISS に搭乗中の宇宙飛行士一覧をリアルタイム表示
- **インタラクティブ操作** - ドラッグで回転、スクロールでズーム

## Tech Stack

- [Three.js](https://threejs.org/) v0.183 - 3D レンダリング
- [Vite](https://vitejs.dev/) v8 - ビルドツール
- [Where The ISS At API](https://wheretheiss.at/) - ISS 位置データ（CORS対応）
- [Open Notify API](http://open-notify.org/) - 乗組員データ
- GLSL シェーダー - Fresnel 大気効果

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

## Project Structure

```
src/
├── index.html    # HTML（UIパネル、キャンバス）
├── main.js       # Three.js シーン、ISS追跡ロジック、シェーダー、ポストプロセス
└── style.css     # UIスタイル（glassmorphism パネル）
static/
├── earth_daymap.jpg   # 地球テクスチャ（昼）
├── earth_night.jpg    # 地球テクスチャ（夜景）
└── earth_bump.jpg     # 地球バンプマップ
```

---

## Claude Code で再現する手順

このプロジェクトは Claude Code を使って対話的に作成しました。以下のプロンプトを順番に実行することで、同じプロダクトを作成できます。

### Step 1: プロジェクトの方向性を伝える

```
課題がData Visualization というものでプロダクトを作成する。
地球+ISS追跡 を作成したい。

- 3D Earth Globe
- ISS position (real-time dot)
- Orbit path (line)
- Trail of past positions
- Open Notify ISS API
- Updates every few seconds
- Simpler but focused
```

> Claude Code が Vite + Three.js のプロジェクトを認識し、3D地球・ISS追跡・UIパネル・乗組員情報を含む完全なコードを生成。API の CORS 問題も自動で対処（Where The ISS At API へのフォールバック）。

### Step 2: ビジュアルの向上

```
現在のビジュアライズをもう少し良くしたいたら、ポストプロセスとか使用すればいいのかな？
```

> Claude Code がポストプロセス（Bloom）、Fresnel シェーダー、その他の改善オプションを提案。

### Step 3: Bloom + Fresnel の実装

```
Bloom + Fresnel大気シェーダーお願い！
```

> UnrealBloomPass によるポストプロセスと、カスタム GLSL Fresnel シェーダーによる大気効果を実装。パラメータの微調整も自動で実施。

### Step 4: 細かい調整

```
この地球の光だけもう少し弱くしたいな！
```

> Bloom の threshold を上げ、ズーム時の白飛びを解消。

```
地球の光の反射だけもう不要にしたい
```

> スペキュラー反射を無効化（specular: 0x000000, shininess: 0）。

### Step 5: GitHub にデプロイ

```
現在の変更を gh コマンドで ギットハブにリポジトリ作成して、push してほしい！
```

> git init → commit → `gh repo create` → push を一括実行。

### Tips

- Claude Code はブラウザ（Playwright）で実際の描画結果を確認しながら調整してくれる
- 「もう少し弱く」「不要にしたい」のような自然な日本語で微調整が可能
- Three.js のバージョンに合った import パスやAPIを自動で確認してくれる

---

## License

MIT
