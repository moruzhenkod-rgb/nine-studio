// Аварийный сброс администратора: если забыт пароль или потерян доступ к Telegram.
// Запускать только при ОСТАНОВЛЕННОМ сервере:  npm run reset-admin
// Удаляет учётную запись администратора и все сессии. Задачи, идеи, проекты и бот остаются.
// После запуска сервера откройте /setup и зарегистрируйтесь заново с ключом из консоли.
const path = require('path');
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch { /* .env необязателен */ }
const db = require('../lib/db');

const state = db.load();
if (!state.admin) {
  console.log('Администратор и так не зарегистрирован — откройте /setup.');
  process.exit(0);
}
if (!process.argv.includes('--yes')) {
  console.log(`Будет удалён администратор «${state.admin.login}» и все его сессии.`);
  console.log('Сервер должен быть остановлен. Для подтверждения запустите:  npm run reset-admin -- --yes');
  process.exit(1);
}
delete state.admin;
state.sessions = [];
if (!Array.isArray(state.securityLog)) state.securityLog = [];
state.securityLog.unshift({ type: 'admin_reset', at: new Date().toISOString(), ip: 'console', ua: '' });
db.save();
console.log('Готово. Запустите сервер и зарегистрируйтесь заново на /setup.');
setTimeout(() => process.exit(0), 200);
