# הכסף שלנו: אתר עצמאי

בית בובות תלת־ממדי לניהול הכסף של המשפחה. האתר עצמאי לגמרי ולא תלוי ב-Claude.

## מה יש בתיקייה

| קובץ | מה הוא עושה |
|---|---|
| `docs/index.html` | הדף עצמו |
| `docs/app.js` | כל הקוד: הבית בתלת־ממד, העורך, החישובים, ההתחברות |
| `docs/firebase-config.js` | ההגדרות של Firebase (כרגע ריק, ראו שלב 2) |
| `docs/icon*.png`, `docs/icon.svg`, `docs/manifest.webmanifest` | אייקון, כדי שאפשר יהיה "להוסיף למסך הבית" בטלפון |
| `firestore.rules` | כללי האבטחה: כל משתמש קורא וכותב רק את הנתונים שלו |
| `firebase.json` | הגדרות לפרסום דרך Firebase Hosting (לא חובה) |

## שני מצבים

**מצב מקומי (בלי הגדרות):** כל עוד `firebase-config.js` ריק, האתר עובד מיד. הנתונים נשמרים רק בדפדפן שבו פותחים אותו, ואין התחברות. זה טוב לניסיון, ויש כפתור "הורדת גיבוי".

**מצב מחובר (עם Firebase):** כל אחד מתחבר עם חשבון Google, והנתונים שלו נשמרים בענן, זמינים מכל מכשיר ופרטיים לו בלבד.

## שלב 1: לפרסם את האתר (הכי פשוט)

1. נכנסים ל-https://app.netlify.com/drop (חינם, צריך להירשם).
2. גוררים לשם את התיקייה `docs`.
3. מקבלים כתובת כמו `https://something.netlify.app`. האתר באוויר במצב מקומי.

(חלופות: GitHub Pages, Cloudflare Pages, או Firebase Hosting עם `firebase deploy`.)

## שלב 2: התחברות עם Google ונתונים בענן

1. נכנסים ל-https://console.firebase.google.com ויוצרים פרויקט חדש (Google Analytics לא נחוץ).
2. **Build ← Authentication ← Get started ← Sign-in method:** מפעילים את **Google**.
3. באותו מקום, בלשונית **Settings ← Authorized domains**, מוסיפים את הכתובת מהשלב הקודם (למשל `something.netlify.app`).
4. **Build ← Firestore Database ← Create database:** בוחרים מיקום (למשל `eur3`) ומצב **production**.
5. בלשונית **Rules** של Firestore מדביקים את התוכן של `firestore.rules` ולוחצים **Publish**. זה השלב שמבטיח שאף אחד לא יראה נתונים של אחר.
6. **Project settings (גלגל השיניים) ← General ← Your apps:** לוחצים על סמל ה-Web (`</>`), נותנים שם ולוחצים Register. מופיע אובייקט `firebaseConfig`.
7. מעתיקים אותו לתוך `docs/firebase-config.js` במקום `null`:
   ```js
   window.FIREBASE_CONFIG = {
     apiKey: "...",
     authDomain: "...firebaseapp.com",
     projectId: "...",
     appId: "..."
   };
   ```
8. מפרסמים שוב (גוררים שוב את `docs` ל-Netlify Drop, לאותו אתר).

הערכים ב-`firebaseConfig` לא סודיים. הם רק מזהים את הפרויקט. האבטחה באה מכללי Firestore ומההתחברות.

## להעביר את הנתונים שלך

בחלון הפתיחה, או בעורך ← "ייבוא, גיבוי ופרטיות":
- **מהגיליון:** בגיליון Google פותחים את הלשונית "חלוקה לקטגוריות", ואז קובץ ← הורדה ← CSV, ובוחרים את הקובץ באתר. נקראים החודש האחרון, החודש שלפניו וטבלת ההיסטוריה.
- **מגיבוי:** קובץ שהורד מ"הורדת גיבוי".

## פרטיות

- כל משתמש שומר במסלול `users/<המזהה שלו>/docs`. הכללים ב-`firestore.rules` חוסמים כל גישה אחרת, גם של בעל הפרויקט דרך האתר.
- בעל הפרויקט ב-Firebase יכול לראות את מסד הנתונים דרך הקונסולה של Firebase, כמו בכל שירות ענן. מי שמשתמש באתר סומך על מי שמנהל את הפרויקט.
- הנתונים לא מוצפנים בצד המשתמש.
