# IT Asset Vision

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2F%20Firestore-FFCA28?logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

## 概要

**IT Asset Vision** は、社内のPC・スマートフォン・モニター・周辺機器・ソフトウェアライセンスなどのIT資産を一元管理するためのWebアプリです。

社内SE・総務部門・管理部門での備品管理を想定し、資産の登録、貸出状況、故障状況、保証期限、棚卸確認状況をダッシュボードで可視化できるようにしました。

Firebase AuthenticationによるGoogleログイン、Firestoreによるユーザー別データ保存に対応しており、ログインしたユーザーごとに資産情報を管理できます。

## 公開URL

https://it-asset-vision.vercel.app/

## 制作目的

このアプリは、ポートフォリオ向けの業務改善アプリとして制作しました。

企業内で実際に発生しやすい「備品管理の属人化」「貸出状況の不明確さ」「故障・保証期限の管理漏れ」「棚卸確認の抜け漏れ」といった課題を想定し、Webアプリとして管理しやすい形に落とし込んでいます。

単なる一覧管理ではなく、ダッシュボード・検索・絞り込み・CSV出力・Firebase連携を組み合わせることで、実務で使われる社内管理システムに近い構成を意識しました。

## 主な機能

### Googleログイン

Firebase Authenticationを使用し、Googleアカウントでログインできます。

ログインしたユーザーごとにFirestore上の保存先を分けているため、他ユーザーの資産情報と混在しない構成にしています。

### IT資産登録

以下の情報を登録できます。

- 管理番号
- 資産名
- カテゴリ
- ステータス
- 利用者・貸出先
- 保管場所
- 購入日
- 保証期限
- 最終棚卸日
- メモ

### 資産ステータス管理

資産ごとに以下のステータスを設定できます。

- 利用可能
- 貸出中
- 修理・点検中
- 故障中
- 廃棄済み

貸出状況や故障状況を視覚的に把握しやすいよう、ステータスごとにバッジ表示を行っています。

### ダッシュボード

登録された資産情報をもとに、以下の件数を自動集計します。

- 総資産数
- 貸出中
- 修理・点検中
- 故障中
- 保証期限30日以内
- 棚卸確認が必要

管理者が確認すべき項目をトップ画面で把握できるようにしています。

### 検索・絞り込み

資産一覧では、以下の条件で検索・絞り込みができます。

- 管理番号
- 資産名
- 利用者
- 保管場所
- メモ
- ステータス
- カテゴリ

登録件数が増えても目的の資産を探しやすい構成にしています。

### 編集・削除

登録済みの資産情報は、画面上から編集・削除できます。

資産情報の更新時にはFirestore上のデータも更新されます。

### CSV出力

表示中の資産一覧をCSV形式で出力できます。

Excelなどで管理台帳として利用できるよう、文字化け対策としてBOM付きUTF-8で出力しています。

## 使用技術

| 分類 | 技術 |
|---|---|
| フロントエンド | React |
| 言語 | TypeScript |
| ビルドツール | Vite |
| スタイリング | Tailwind CSS |
| アイコン | lucide-react |
| 認証 | Firebase Authentication |
| データベース | Cloud Firestore |
| デプロイ | Vercel |

## 工夫したポイント

### 実務で使われる管理台帳をWebアプリ化

企業の社内SEや総務部門で発生しやすいIT資産管理業務を想定し、Excel台帳に近い情報項目をWebアプリ上で管理できるようにしました。

### ユーザー別データ保存

Firestoreの保存先を以下のように設計し、ログインユーザーごとにデータを分離しています。

```txt
users/{userId}/assets/{assetId}
