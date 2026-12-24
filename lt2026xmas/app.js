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
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// 問題を追加したら、ここにIDを追加してください。
// 問題文はquestions/q001などに登録します。
const QUESTION_IDS = ["q005", "q001", "q002", "q003", "q004", "q007", "q008", "q006", "q009"];

const $ = (id) => document.getElementById(id);
const authPanel = $("auth-panel");
const gamePanel = $("game-panel");
const startPanel = $("start-panel");
let currentQuestionId = null;
let progressByQuestionId = new Map();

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

$("submit-button").addEventListener("click", submitAnswer);
$("next-button").addEventListener("click", () => {
  const user = auth.currentUser;
  if (user) showCurrentQuestion(user);
});
$("start-button").addEventListener("click", () => {
  const user = auth.currentUser;
  if (user) showCurrentQuestion(user);
});
$("previous-question-button").addEventListener("click", () => {
  if (!currentQuestionId) {
    showQuestion(QUESTION_IDS[QUESTION_IDS.length - 1]);
  } else {
    moveToRelativeQuestion(-1);
  }
});
$("next-question-button").addEventListener("click", () => moveToRelativeQuestion(1));
$("answer-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter") submitAnswer();
});

onAuthStateChanged(auth, async (user) => {
  authPanel.hidden = !!user;
  startPanel.hidden = true;
  gamePanel.hidden = true;
  if (!user) {
    currentQuestionId = null;
    progressByQuestionId = new Map();
    startPanel.hidden = true;
    gamePanel.hidden = true;
    return;
  }

  await loadProgress(user);
  if (progressByQuestionId.size === 0) {
    gamePanel.hidden = true;
    startPanel.hidden = false;
    return;
  }

  startPanel.hidden = true;
  gamePanel.hidden = false;
  await showCurrentQuestion(user);
});

async function loadProgress(user) {
  progressByQuestionId = new Map();
  for (const questionId of QUESTION_IDS) {
    const progressSnap = await getDoc(doc(db, "users", user.uid, "progress", questionId));
    if (progressSnap.exists()) progressByQuestionId.set(questionId, progressSnap.data());
  }
}

async function showCurrentQuestion(user) {
  startPanel.hidden = true;
  gamePanel.hidden = true;

  let nextQuestionId = null;
  for (const questionId of QUESTION_IDS) {
    if (!progressByQuestionId.has(questionId)) {
      nextQuestionId = questionId;
      break;
    }
  }

  if (nextQuestionId) {
    await showQuestion(nextQuestionId, false);
  } else {
    showAllCleared();
  }
}

function showAllCleared() {
  currentQuestionId = null;
  gamePanel.hidden = false;
  $("question-title").textContent = "おめでとうございます！";
  $("question-text").textContent = "すべての謎を解き、侵入者の正体を突き止めました。どうやらサンタとはぐれてしまったようです。優しく送り出してあげましょう。来年はあなたにとってもっと良い一年になりますように。メリークリスマス！";
  $("question-hint").hidden = true;
  $("game-message").textContent = "";
  $("answer-label").hidden = true;
  $("answer-input").hidden = true;
  $("submit-button").hidden = true;
  $("next-button").hidden = true;
  $("previous-question-button").hidden = true;
  $("next-question-button").hidden = true;
}

async function showQuestion(questionId, solvedView = progressByQuestionId.has(questionId)) {
  gamePanel.hidden = true;
  $("previous-question-button").textContent = "◀ 前の問題";
  $("game-message").textContent = "";
  $("question-hint").hidden = true;
  $("answer-input").value = "";
  $("answer-input").readOnly = false;
  $("next-button").hidden = true;

  try {
    const questionSnap = await getDoc(doc(db, "questions", questionId));
    if (!questionSnap.exists()) throw new Error(`問題データ ${questionId} がありません。`);

    currentQuestionId = questionId;
    const question = questionSnap.data();
    $("question-title").textContent = question.title ?? "問題";
    $("question-text").replaceChildren();
    appendQuestionPart($("question-text"), question.question1_type, question.question1);
    appendQuestionPart($("question-text"), question.question2_type, question.question2);
    if (question.question1 == null && question.question2 == null && question.question) {
      appendQuestionPart($("question-text"), 1, question.question);
    }
    const hint = question.hint == null ? "" : String(question.hint);
    $("question-hint-text").textContent = hint;
    $("question-hint").hidden = !hint;

    const isSolved = progressByQuestionId.has(questionId);
    $("answer-label").hidden = isSolved;
    $("answer-input").hidden = isSolved;
    $("submit-button").hidden = isSolved;
    $("submit-button").disabled = isSolved;

    const index = QUESTION_IDS.indexOf(questionId);
    let accessibleEnd = QUESTION_IDS.length - 1;
    for (let i = 0; i < QUESTION_IDS.length; i++) {
      if (!progressByQuestionId.has(QUESTION_IDS[i])) {
        accessibleEnd = i;
        break;
      }
    }

    $("previous-question-button").hidden = !(index > 0);
    $("next-question-button").hidden = !(index < accessibleEnd);
    gamePanel.hidden = false;
  } catch (error) {
    console.error("Question load failed:", error);
    $("question-hint").hidden = true;
    $("question-title").textContent = "問題を読み込めません";
    $("question-text").textContent = error.message ?? "Firestoreの設定を確認してください。";
    gamePanel.hidden = false;
  }
}

async function moveToRelativeQuestion(offset) {
  const index = QUESTION_IDS.indexOf(currentQuestionId);
  if (index < 0) return;
  await showQuestion(QUESTION_IDS[index + offset]);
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
    progressByQuestionId.set(currentQuestionId, { submittedAnswer: answer, cleared: true });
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
