import { type Locator, type Page, expect } from '@playwright/test';

/** Simple Page Object for https://demo.playwright.dev/todomvc */
export class TodoPage {
  readonly page: Page;
  readonly newTodo: Locator;
  readonly items: Locator;
  readonly counter: Locator;

  constructor(page: Page) {
    this.page = page;
    this.newTodo = page.getByPlaceholder('What needs to be done?');
    this.items = page.getByTestId('todo-item');
    this.counter = page.getByTestId('todo-count');
  }

  async open() {
    await this.page.goto('https://demo.playwright.dev/todomvc/#/');
  }

  async add(...titles: string[]) {
    for (const title of titles) {
      await this.newTodo.fill(title);
      await this.newTodo.press('Enter');
    }
  }

  async toggle(title: string) {
    await this.items.filter({ hasText: title }).getByRole('checkbox').check();
  }

  async filter(name: 'All' | 'Active' | 'Completed') {
    await this.page.getByRole('link', { name }).click();
  }

  async expectTitles(titles: string[]) {
    await expect(this.items).toHaveText(titles);
  }
}
