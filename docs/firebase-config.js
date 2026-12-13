/* הגדרות Firebase של האתר.
   כל עוד כאן כתוב null, האתר עובד ב"מצב מקומי": הנתונים נשמרים רק בדפדפן.
   אחרי שפותחים פרויקט ב-Firebase (ראו README.md), מחליפים את null באובייקט ההגדרות, למשל:
   window.FIREBASE_CONFIG = {
     apiKey: "...",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project",
     appId: "..."
   };
   הערכים האלה לא סודיים: הם מזהים את הפרויקט, והאבטחה עצמה נעשית בכללי firestore.rules. */
window.FIREBASE_CONFIG = null;
