仲間内謎解きサイト（Firebase Spark向けスターター）

【1】Firebaseでプロジェクトを作成
- https://console.firebase.google.com/
- Sparkプランを選択
- Webアプリを登録し、SDK設定値を app.js の firebaseConfig に転記

【2】Authentication
- Authentication > 始める
- Sign-in method で「メール/パスワード」を有効化

【3】Firestore
- Firestore Databaseを作成
- 本番モードを選び、firestore.rules の内容をルール画面に貼り付けて公開

【4】問題データを登録（Firestoreのデータ画面から手動作成）
questions/q001:
  title: "第1問"
  question: "パンはパンでも食べられないパンは？"
  previousQuestionId: null

answers/q001:
  answer: "フライパン"

questions/q002:
  title: "第2問"
  question: "ここに第2問の問題文"
  previousQuestionId: "q001"

answers/q002:
  answer: "ここに第2問の正解"

※ answers は answers コレクションのドキュメントとして作成。
※ 正解は大文字小文字・空白などを含め完全一致です。
※ 問題を増やす場合は app.js の QUESTION_IDS にIDを追加し、
  questions と answers に同じIDのドキュメントを作成します。
※ 2問目以降の previousQuestionId には直前の問題IDを設定します。

【5】app.js の firebaseConfig を設定してGitHubへ
- index.html / style.css / app.js をGitHub Pagesの公開リポジトリへ配置
- Firebase Authenticationの承認済みドメインに GitHub Pages のホスト名を追加
  例: username.github.io

【重要な制限・注意】
- この構成はCloud Functionsを使わず、Firestore Security Rules内のget()で正解を照合します。
- 正解データはクライアントから読み取れませんが、誤答を何度も試すことへの強固な回数制限はありません。
- Firestoreの無料枠・ルール評価のアクセス回数制限があります。小規模な仲間内利用を想定しています。
- Firestoreのルールを公開する前に、必ずテストしてください。
- apiKey等のFirebase Web設定値は秘密鍵ではありません。データ保護はSecurity Rulesで行います。
