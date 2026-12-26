import { test, expect } from '@playwright/test';
import { fresh } from '../src/engine';
import { beginPlan, planDaily } from '../src/planner';
import { miniLessons } from '../src/mini-lessons';
import { exercisePrompt, lessons } from '../src/content';
test('install walkthrough, lesson, persisted progress and account isolation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'iPhone' }).click();
  await expect(page.getByText('Add Zaban to your Home Screen')).toBeVisible();
  await expect(page.getByText('Tap Share.')).toBeVisible();
  // The walkthrough is remembered, so a reload goes straight to sign-in.
  await page.reload();
  await page.getByRole('button', { name: /Auveen Owner preview/ }).click();
  await expect(page.getByText('Your dashboard')).toBeVisible();
  await page.getByRole('button', { name: 'Start placement' }).click();
  await page.getByRole('button', { name: 'ب', exact: true }).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText('Well done!')).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('textarea').fill('چ');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Close lesson' }).click();
  await page.reload();
  await expect(page.getByText('Your dashboard')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume practice' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume practice' }).click();
  await expect(page.getByText('3/20', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close lesson' }).click();
  await page.getByRole('button', { name: 'Profile', exact: true }).first().click();
  await expect(page.getByText(/20 XP/)).toBeVisible();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).first().click();
  await page.getByRole('button', { name: /Test learner Learner preview/ }).click();
  await page.getByRole('button', { name: 'Profile', exact: true }).first().click();
  await expect(page.getByText(/0 XP/)).toBeVisible();
});
test('admin local invite and redeem once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('zaban-setup', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: /Auveen Owner preview/ }).click();
  await page.getByRole('button', { name: 'Admin', exact: true }).first().click();
  await page.getByPlaceholder('Learner name').fill('Synthetic cousin');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  const code = await page.locator('.notice .wrap').innerText();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).first().click();
  await page.getByPlaceholder('Paste code').fill(code);
  await page.getByRole('button', { name: 'Redeem invitation' }).click();
  await expect(page.getByText('سلام، Synthetic cousin!')).toBeVisible();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).first().click();
  await page.getByPlaceholder('Paste code').fill(code);
  await page.getByRole('button', { name: 'Redeem invitation' }).click();
  await expect(page.getByText('Invalid, suspended or already used invitation.')).toBeVisible();
});
test('mobile layout and reading practice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('zaban-setup', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: /Auveen Owner preview/ }).click();
  await expect(page.getByRole('button', { name: 'Start placement' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Explore', exact: true }).last().click();
  await page.getByRole('button', { name: /Public transport development/ }).click();
  await page.getByRole('button', { name: 'دولت', exact: true }).click();
  await expect(page.getByText('Government', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save word' }).click();
  await page.getByRole('button', { name: 'Review', exact: true }).last().click();
  await expect(page.getByText('Government', { exact: true })).toBeVisible();
});
test('I don’t know reveals the answer and advances without typing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 650 });
  await page.addInitScript(() => localStorage.setItem('zaban-setup', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: /Auveen Owner preview/ }).click();
  await page.getByRole('button', { name: 'Start placement' }).click();
  await page.getByRole('button', { name: "I don't know" }).click();
  await expect(page.getByText('Let’s review the answer')).toBeVisible();
  await expect(page.locator('.feedback-example')).toHaveText('ب');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: "I don't know" }).click();
  await expect(page.locator('.feedback-example')).toHaveText('چ');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText('3/20', { exact: true })).toBeVisible();
});

test('opens a mini-lesson before the matching exercise and keeps its place on mobile', async ({ page }) => {
  const state = { ...fresh(), onboarded: true };
  const plan = beginPlan(planDaily(state), '12345678-1234-4234-8234-123456789012', '2026-12-26');
  const lesson = plan.miniLesson!;
  expect(lesson).toBeDefined();
  plan.cursor = lesson.before;
  await page.setViewportSize({ width: 320, height: 650 });
  await page.addInitScript(
    (seed) => {
      localStorage.setItem('zaban-setup', '1');
      if (!localStorage.getItem('zaban-progress-v1:preview-owner'))
        localStorage.setItem('zaban-progress-v1:preview-owner', JSON.stringify(seed));
    },
    { ...state, pendingSession: plan },
  );
  await page.goto('/');
  await page.getByRole('button', { name: /Auveen Owner preview/ }).click();
  await page.getByRole('button', { name: 'Resume practice' }).click();
  await expect(page.getByRole('heading', { name: miniLessons[lesson.id].title })).toBeVisible();
  await expect(page.locator('.mini-lesson-persian').first()).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Close lesson' }).click();
  await page.getByRole('button', { name: 'Resume practice' }).click();
  await expect(page.getByText('Mini-lesson', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Practice this' }).click();
  await expect(
    page.getByRole('heading', { name: exercisePrompt(plan.exercises[lesson.before]) }),
  ).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(lesson.before));
  await page.getByRole('button', { name: 'Close lesson' }).click();
  await page.getByRole('button', { name: 'Resume practice' }).click();
  await expect(page.getByText('Mini-lesson', { exact: true })).not.toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(lesson.before));
});

test('listening and revealed Persian answers use quiet ear controls', async ({ page }) => {
  const exercises = lessons.flatMap((lesson) => lesson.exercises);
  const listening = exercises.find((e) => e.concept === 'hello-audio')!;
  const writing = exercises.find((e) => e.concept === 'prevention')!;
  const plan = beginPlan(
    { id: 'ear-test', title: 'Ear test', exercises: [listening, writing] },
    '12345678-1234-4234-8234-123456789012',
    '2026-12-26',
  );
  await page.setViewportSize({ width: 320, height: 650 });
  await page.addInitScript(
    (seed) => {
      localStorage.setItem('zaban-setup', '1');
      localStorage.setItem('zaban-progress-v1:preview-owner', JSON.stringify(seed));
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: class {
          constructor(readonly text: string) {}
        },
      });
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          getVoices: () => [{ lang: 'fa-IR' }],
          cancel: () => {},
          speak: (utterance: SpeechSynthesisUtterance) => {
            document.body.dataset.spoken = utterance.text;
            utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
            utterance.onend?.(new Event('end') as SpeechSynthesisEvent);
          },
        },
      });
    },
    { ...fresh(), onboarded: true, pendingSession: plan },
  );
  await page.goto('/');
  await page.getByRole('button', { name: /Auveen Owner preview/ }).click();
  await page.getByRole('button', { name: 'Resume practice' }).click();
  const transcript = page.getByRole('button', { name: 'Reveal transcript' });
  await expect(transcript).toHaveCount(0);
  await page.getByRole('button', { name: 'Tap to hear the audio' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-spoken', listening.audio!);
  await transcript.click();
  await expect(page.getByText(listening.audio!, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: "I don't know" }).click();
  await expect(page.getByText('Not scored')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: "I don't know" }).click();
  const feedback = page.locator('.feedback');
  await expect(feedback.locator('p')).toHaveText(['پیشگیری', 'pishgiri']);
  const before = await feedback.innerText();
  await feedback.getByRole('button', { name: 'Hear the Persian answer' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-spoken', 'پیشگیری');
  expect(await feedback.innerText()).toBe(before);
});
