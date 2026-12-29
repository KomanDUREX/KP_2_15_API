
import { HttpError, json } from './http.js';
import { authRoute, currentUser } from './auth.js';
import { resourceRoute } from './resources.js';

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname;

      // Перевірка доступності API
      if (path === '/api/health' && request.method === 'GET') {
        return json({ ok: true });
      }

      // Реєстрація, вхід, перевірка сесії та вихід
      if (path.startsWith('/api/auth/')) {
        return await authRoute(request, env.DB, path);
      }

      // Захищені завдання та проєкти
      if (/^\/api\/(tasks|projects)(?:\/|$)/.test(path)) {
        const user = await currentUser(request, env.DB);

        return await resourceRoute(request, env.DB, path, user.id);
      }

      // Невідомий маршрут
      return json({ error: 'Not found' }, 404);
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.message }, error.status);
      }

      console.error('Request failed', error.name);

      return json({ error: 'Internal server error' }, 500);
    }
  },
};
