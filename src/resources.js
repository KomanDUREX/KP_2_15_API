
import { HttpError, json, body, text } from './http.js';

const statuses = ['todo', 'in_progress', 'done'];
const priorities = ['low', 'medium', 'high'];

function choice(value, values) {
  if (!values.includes(value)) {
    throw new HttpError(400, 'Invalid value');
  }
  return value;
}

async function values(db, table, data, owner) {
  if (table === 'projects') {
    return [text(data.name, 120)];
  }

  const project = data.project_id ?? null;

  if (project !== null) {
    if (!Number.isSafeInteger(project) || project < 1) {
      throw new HttpError(400, 'Invalid project');
    }

    const row = await db
      .prepare(
        `SELECT id FROM projects
         WHERE id = ? AND owner_id = ?`
      )
      .bind(project, owner)
      .first();

    if (!row) {
      throw new HttpError(404, 'Project not found');
    }
  }

  return [
    text(data.title, 160),
    text(data.description ?? '', 2000, false),
    choice(data.status ?? 'todo', statuses),
    choice(data.priority ?? 'medium', priorities),
    project,
  ];
}

export async function resourceRoute(request, db, path, owner) {
  const match = path.match(/^\/api\/(tasks|projects)(?:\/(\d+))?$/);

  if (!match) {
    throw new HttpError(404, 'Not found');
  }

  const [, table, rawId] = match;
  const id = rawId ? Number(rawId) : null;

  if (id !== null && (!Number.isSafeInteger(id) || id < 1)) {
    throw new HttpError(400, 'Invalid id');
  }

  const method = request.method;

  const fields =
    table === 'projects'
      ? ['name']
      : ['title', 'description', 'status', 'priority', 'project_id'];

  // Отримання списку власних записів
  if (method === 'GET' && id === null) {
    const { results } = await db
      .prepare(
        `SELECT * FROM ${table}
         WHERE owner_id = ?
         ORDER BY id DESC`
      )
      .bind(owner)
      .all();

    return json(results);
  }

  // Отримання одного власного запису
  if (method === 'GET' && id !== null) {
    const row = await db
      .prepare(
        `SELECT * FROM ${table}
         WHERE id = ? AND owner_id = ?`
      )
      .bind(id, owner)
      .first();

    if (!row) {
      throw new HttpError(404, 'Not found');
    }

    return json(row);
  }

  // Створення нового запису
  if (method === 'POST' && id === null) {
    const v = await values(db, table, await body(request), owner);
    const placeholders = fields.map(() => '?').join(', ');

    const row = await db
      .prepare(
        `INSERT INTO ${table}
         (${fields.join(', ')}, owner_id)
         VALUES (${placeholders}, ?)
         RETURNING *`
      )
      .bind(...v, owner)
      .first();

    return json(row, 201);
  }

  // Редагування власного запису
  if (method === 'PUT' && id !== null) {
    const v = await values(db, table, await body(request), owner);
    const assignments = fields.map((field) => `${field} = ?`).join(', ');

    const row = await db
      .prepare(
        `UPDATE ${table}
         SET ${assignments}
         WHERE id = ? AND owner_id = ?
         RETURNING *`
      )
      .bind(...v, id, owner)
      .first();

    if (!row) {
      throw new HttpError(404, 'Not found');
    }

    const updated = await db.prepare(
      'SELECT * FROM ' + table + ' WHERE id = ? AND owner_id = ?'
    ).bind(id, owner).first();
    return json(updated);
  }

  // Видалення власного запису
  if (method === 'DELETE' && id !== null) {
    if (table === 'projects') {
      const task = await db
        .prepare(
          `SELECT id FROM tasks
           WHERE project_id = ? AND owner_id = ?
           LIMIT 1`
        )
        .bind(id, owner)
        .first();

      if (task) {
        throw new HttpError(409, 'Project is not empty');
      }
    }

    const result = await db
      .prepare(
        `DELETE FROM ${table}
         WHERE id = ? AND owner_id = ?`
      )
      .bind(id, owner)
      .run();

    if (!result.meta.changes) {
      throw new HttpError(404, 'Not found');
    }

    return json({ ok: true });
  }

  throw new HttpError(405, 'Method not allowed');
}
