import { all, get, run, lastId, transaction } from './db.js';
import { courses, plans } from './content.js';

export function seedDatabase() {
  const courseCount = Number(get('SELECT COUNT(*) AS n FROM courses')?.n || 0);
  const planCount = Number(get('SELECT COUNT(*) AS n FROM plans')?.n || 0);

  if (courseCount === 0) {
    transaction(() => {
      for (const course of courses) {
        run(
          `INSERT INTO courses (slug, title, tagline, description, category, level, is_premium, accent, monogram, hours, position)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            course.slug,
            course.title,
            course.tagline,
            course.description,
            course.category,
            course.level,
            course.is_premium ? 1 : 0,
            course.accent,
            course.monogram,
            course.hours,
            course.position,
          ],
        );
        const courseId = lastId();

        course.lessons.forEach((lesson, lessonIndex) => {
          run(
            `INSERT INTO lessons (course_id, position, title, summary, duration_min, content, is_preview)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              courseId,
              lessonIndex + 1,
              lesson.title,
              lesson.summary,
              lesson.duration,
              JSON.stringify(lesson.content || []),
              lesson.is_preview ? 1 : 0,
            ],
          );
          const lessonId = lastId();

          (lesson.quiz || []).forEach((question, questionIndex) => {
            run(
              `INSERT INTO quiz_questions (lesson_id, position, prompt, options, correct_index, explanation)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [
                lessonId,
                questionIndex + 1,
                question.prompt,
                JSON.stringify(question.options),
                question.correct,
                question.explanation || '',
              ],
            );
          });

          (lesson.exercises || []).forEach((exercise, exerciseIndex) => {
            run(
              `INSERT INTO exercises (lesson_id, position, title, instructions, kind, options, answer, hint)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                lessonId,
                exerciseIndex + 1,
                exercise.title,
                exercise.instructions,
                exercise.kind || 'choice',
                JSON.stringify(exercise.options || []),
                exercise.answer,
                exercise.hint || '',
              ],
            );
          });
        });
      }
    });
  }

  if (planCount === 0) {
    transaction(() => {
      for (const plan of plans) {
        run(
          `INSERT INTO plans (code, name, price_cents, period, tagline, features, highlight, position)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            plan.code,
            plan.name,
            plan.price_cents,
            plan.period,
            plan.tagline,
            JSON.stringify(plan.features),
            plan.highlight,
            plan.position,
          ],
        );
      }
    });
  }

  return {
    courses: Number(all('SELECT COUNT(*) AS n FROM courses')[0]?.n || 0),
    lessons: Number(all('SELECT COUNT(*) AS n FROM lessons')[0]?.n || 0),
    questions: Number(all('SELECT COUNT(*) AS n FROM quiz_questions')[0]?.n || 0),
    exercises: Number(all('SELECT COUNT(*) AS n FROM exercises')[0]?.n || 0),
    plans: Number(all('SELECT COUNT(*) AS n FROM plans')[0]?.n || 0),
  };
}
