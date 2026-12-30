# TaskFlow API — КП 2-15
Продовження захищеного CRUD КП 2-14. Міграція 0004_status_revision.sql додає status_version та тригер для зміни статусу.

PATCH /api/tasks/:id/status: { "status": "in_progress", "version": 0 }.
200 — прийнято або вже досягнуто; 409 — інша версія й статус; 404 — запис відсутній або іншого власника; 401 — немає дійсної сесії.

## Запуск
У сусідньому каталозі client: npm ci, npm run build.
У server: npm ci, npx wrangler d1 migrations apply DB --local, npm run local.
У другому терміналі: npm run test:status, npm run test:api, npm test -- --run.
Для релізу: npx wrangler deploy --dry-run; створити власну D1, заповнити binding DB, застосувати remote migrations та виконати npx wrangler deploy.
Клієнт: https://github.com/KomanDUREX/KP_2_15
