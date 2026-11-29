// Пустышка вместо нативных плагинов (AdMob, Firebase, отзывы, уведомления) в сборках для веб-порталов:
// порталы разрешают только свою рекламу, поэтому кода чужих рекламных сетей в архиве быть не должно.
// В браузере эти плагины и так не вызываются (только при Capacitor.isNativePlatform()).
export const AdMob = undefined;
export const RewardAdPluginEvents = {};
export const FirebaseAnalytics = undefined;
export const FirebaseCrashlytics = undefined;
export const InAppReview = undefined;
export const LocalNotifications = undefined;
export default {};
