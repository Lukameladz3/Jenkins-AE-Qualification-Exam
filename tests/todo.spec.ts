import { test, expect } from '@playwright/test';
import { TodoPage } from '../pages/TodoPage';

/** Tests against the TodoMVC demo app hosted by the Playwright team (very stable). */
test.describe('TodoMVC demo app', () => {
  let todo: TodoPage;

  test.beforeEach(async ({ page }) => {
    todo = new TodoPage(page);
    await todo.open();
  });

  test('C201 user can add todo items', { tag: '@smoke' }, async () => {
    await todo.add('Install Jenkins', 'Write Jenkinsfile');
    await todo.expectTitles(['Install Jenkins', 'Write Jenkinsfile']);
    await expect(todo.counter).toHaveText('2 items left');
  });

  test('C202 user can complete a todo item', { tag: '@regression' }, async () => {
    await todo.add('Configure cron trigger', 'Publish HTML report');
    await todo.toggle('Configure cron trigger');
    await expect(todo.counter).toHaveText('1 item left');
  });

  test('C203 "Active" and "Completed" filters work', { tag: '@regression' }, async () => {
    await todo.add('Copy artifacts', 'Send results to TestRail');
    await todo.toggle('Copy artifacts');

    await todo.filter('Active');
    await todo.expectTitles(['Send results to TestRail']);

    await todo.filter('Completed');
    await todo.expectTitles(['Copy artifacts']);
  });
});
