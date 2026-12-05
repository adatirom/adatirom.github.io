// Firebase Console > プロジェクトの設定 > マイアプリ に表示された値を設定してください。
const firebaseConfig = {
  apiKey: "AIzaSyCGqoGjwovwF8iHyRrzT-zj5zRiVbA1pcw",
  authDomain: "lt-josai2-nazotoki.firebaseapp.com",
  projectId: "lt-josai2-nazotoki",
  storageBucket: "lt-josai2-nazotoki.firebasestorage.app",
  messagingSenderId: "504152494593",
  appId: "1:504152494593:web:0924679e552968d1296600"
};

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// 問題を追加したら、ここにIDを追加してください。
// 問題文はquestions/q001などに登録します。
const QUESTION_IDS = ["q005", "q001", "q002", "q003", "q004", "q007", "q008", "q006"];

const $ = (id) => document.getElementById(id);
const authPanel = $("auth-panel");
const gamePanel = $("game-panel");
let currentQuestionId = null;

$("login-button").addEventListener("click", async () => {
  setAuthMessage("");
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (error) {
    setAuthMessage(authErrorMessage(error));
  }
});

$("register-button").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  setAuthMessage("");

  if (!email || !password) {
    setAuthMessage("メールアドレスとパスワードを入力してください。");
    return;
  }

  const button = $("register-button");
  button.disabled = true;
  setAuthMessage("登録しています…");
  try {
    await createUserWithEmailAndPassword(auth, email, password);
  } catch (error) {
    console.error("Registration failed:", error);
    setAuthMessage(authErrorMessage(error));
  } finally {
    button.disabled = false;
  }
});

$("logout-button").addEventListener("click", () => signOut(auth));
$("submit-button").addEventListener("click", submitAnswer);
$("next-button").addEventListener("click", () => {
  const user = auth.currentUser;
  if (user) showCurrentQuestion(user);
});
$("answer-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter") submitAnswer();
});

onAuthStateChanged(auth, async (user) => {
  authPanel.hidden = !!user;
  gamePanel.hidden = !user;
  if (!user) {
    currentQuestionId = null;
    return;
  }
  $("user-label").textContent = user.email ?? "ログイン中";
  await showCurrentQuestion(user);
});

async function showCurrentQuestion(user) {
  $("game-message").textContent = "";
  $("answer-input").value = "";
  $("answer-input").readOnly = false;
  $("answer-label").hidden = false;
  $("answer-input").hidden = false;
  $("submit-button").hidden = false;
  $("submit-button").disabled = true;
  $("next-button").hidden = true;

  try {
    for (const questionId of QUESTION_IDS) {
      const progressRef = doc(db, "users", user.uid, "progress", questionId);
      const progressSnap = await getDoc(progressRef);
      if (progressSnap.exists()) continue;

      // Firestoreルールでも前の問題をクリアしているか検証します。
      const questionSnap = await getDoc(doc(db, "questions", questionId));
      if (!questionSnap.exists()) {
        throw new Error(`問題データ ${questionId} がありません。`);
      }

      currentQuestionId = questionId;
      const question = questionSnap.data();
      $("question-title").textContent = question.title ?? "問題";
      $("question-text").replaceChildren();
      appendQuestionPart($("question-text"), question.question1_type, question.question1);
      appendQuestionPart($("question-text"), question.question2_type, question.question2);
      if (question.question1 == null && question.question2 == null && question.question) {
        appendQuestionPart($("question-text"), 1, question.question);
      }
      $("submit-button").disabled = false;
      return;
    }

    currentQuestionId = null;
    $("question-title").textContent = "全問クリア！";
    $("question-text").textContent = "おめでとうございます。すべての謎を解きました！";
    $("answer-input").hidden = true;
    $("submit-button").hidden = true;
  } catch (error) {
    console.error("Question load failed:", error);
    const messages = {
      "permission-denied": "Firestoreルールが公開されていないか、読み取り権限がありません。",
      "unauthenticated": "ログイン情報が無効です。ログアウトして再ログインしてください。",
      "unavailable": "Firestoreへ接続できません。ネットワーク設定を確認してください。",
      "failed-precondition": "Firestoreのインデックスまたは設定を確認してください。"
    };
    const detail = error.code ? messages[error.code] : error.message;
    $("question-title").textContent = "問題を読み込めません";
    $("question-text").textContent = detail ?? "Firestoreの設定を確認してください。";
  }
}

function appendQuestionPart(container, type, value) {
  if (!value || Number(type) === 0) return;

  if (Number(type) === 1) {
    const paragraph = document.createElement("p");
    paragraph.className = "question-part text";
    paragraph.textContent = String(value);
    container.appendChild(paragraph);
  } else if (Number(type) === 2) {
    const image = document.createElement("img");
    image.className = "question-part image";
    image.src = String(value);
    image.alt = "問題画像";
    image.loading = "lazy";
    container.appendChild(image);
  }
}

async function submitAnswer() {
  const user = auth.currentUser;
  if (!user || !currentQuestionId) return;

  const answer = $("answer-input").value.trim();
  if (!answer) {
    $("game-message").textContent = "回答を入力してください。";
    return;
  }

  $("submit-button").disabled = true;
  $("game-message").textContent = "回答を確認しています…";

  try {
    // 正解の場合だけFirestoreルールがこの書き込みを許可します。
    await setDoc(doc(db, "users", user.uid, "progress", currentQuestionId), {
      submittedAnswer: answer,
      cleared: true,
      clearedAt: serverTimestamp()
    });
    $("game-message").textContent = "正解！次に進むボタンを押してください。";
    $("answer-label").hidden = true;
    $("submit-button").hidden = true;
    $("next-button").hidden = false;
  } catch (error) {
    console.error(error);
    if (error.code === "permission-denied") {
      console.warn("Answer rejected:", { questionId: currentQuestionId, submittedAnswer: answer });
      try {
        const questionSnap = await getDoc(doc(db, "questions", currentQuestionId));
        const question = questionSnap.data();
        const previousQuestionId = question.previousQuestionId;
        const isFirst = previousQuestionId == null || previousQuestionId === "" || previousQuestionId === "null";
        if (!isFirst) {
          const previousSnap = await getDoc(doc(db, "users", user.uid, "progress", previousQuestionId));
          if (!previousSnap.exists()) {
            rejectAnswer(`前の問題 (${previousQuestionId}) をクリアしていません。`);
            return;
          }
        }
        rejectAnswer("不正解");
      } catch (diagnosticError) {
        console.error("Answer diagnostic failed:", diagnosticError);
        rejectAnswer("不正解、または前の問題をクリアしていません。");
      }
    } else {
      $("game-message").textContent = "通信エラーが発生しました。時間をおいて再度お試しください。";
    }
    $("submit-button").disabled = false;
  }
}

const answerInput = $("answer-input");
answerInput.addEventListener("pointerdown", () => {
  if (answerInput.readOnly) answerInput.readOnly = false;
});
answerInput.addEventListener("click", () => {
  if (answerInput.readOnly) answerInput.readOnly = false;
});

function rejectAnswer(message) {
  $("game-message").textContent = message;
  answerInput.readOnly = true;
  answerInput.blur();
}

function setAuthMessage(message) {
  $("auth-message").textContent = message;
}

function authErrorMessage(error) {
  const messages = {
    "auth/invalid-email": "メールアドレスの形式を確認してください。",
    "auth/weak-password": "パスワードは6文字以上にしてください。",
    "auth/email-already-in-use": "このメールアドレスは登録済みです。",
    "auth/invalid-credential": "メールアドレスまたはパスワードが違います。",
    "auth/operation-not-allowed": "Firebaseでメール/パスワード認証が有効になっていません。",
    "auth/unauthorized-domain": "このドメインはFirebaseの承認済みドメインに登録されていません。",
    "auth/network-request-failed": "ネットワーク接続を確認してください。",
    "auth/too-many-requests": "試行回数が多すぎます。しばらく待ってから再試行してください。"
  };
  return messages[error.code] ?? "認証に失敗しました。入力内容を確認してください。";
}
