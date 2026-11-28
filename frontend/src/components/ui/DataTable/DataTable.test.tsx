import { worthSearching } from './DataTable.helpers';
import { screen, within, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPhone } from '../../../test-utils/media';
import { renderRoute } from '../../../test-utils/router';
import { DataTable } from '.';
import { compareValues } from './DataTable.helpers';
import type { Column } from './DataTable.types';
import type { Pet } from './DataTable.test.types';

const pets: Pet[] = [
  { id: 'p1', name: 'Max', age: 7 },
  { id: 'p2', name: 'bella', age: 2 },
  { id: 'p3', name: 'Charlie', age: 12 },
];

const columns: Column<Pet>[] = [
  { key: 'name', header: 'Name', render: (p) => p.name, sortValue: (p) => p.name },
  { key: 'age', header: 'Age', render: (p) => `${p.age} y`, sortValue: (p) => p.age, align: 'right' },
  { key: 'note', header: 'Note', render: () => 'n/a', hideOnNarrow: true },
];

function names() {
  return screen.getAllByTestId('pet-row').map((row) => within(row).getAllByRole('cell')[0]?.textContent);
}

function renderTable(
  props: Partial<Parameters<typeof DataTable<Pet>>[0]> = {},
  route = '/pets',
): ReturnType<typeof renderRoute> {
  return renderRoute(
    <DataTable<Pet>
      rows={pets}
      columns={columns}
      getRowId={(p) => p.id}
      searchText={(p) => p.name}
      emptyMessage="No pets yet"
      testId="pets"
      rowTestId="pet-row"
      {...props}
    />,
    { path: '/pets', route },
  );
}

describe('compareValues', () => {
  it('compares numbers numerically and strings naturally ignoring case', () => {
    expect(compareValues(2, 10)).toBeLessThan(0);
    expect(compareValues('item 2', 'item 10')).toBeLessThan(0);
    expect(compareValues('apple', 'APPLE')).toBe(0);
  });
});

describe('DataTable', { timeout: 20000 }, () => {
  afterEach(() => vi.unstubAllGlobals());

  it('applies the default sort when the URL has none', () => {
    renderTable({ defaultSort: { key: 'age', direction: 'desc' } });
    expect(names()).toEqual(['Charlie', 'Max', 'bella']);
  });

  it('reads search and sort from the URL', () => {
    renderTable({}, '/pets?q=a&sort=name:desc');
    expect(names()).toEqual(['Max', 'Charlie', 'bella']);
    expect(screen.getByTestId('pets-search')).toHaveValue('a');
  });

  it('typing a search writes q to the URL and resets the page', async () => {
    const { user } = renderTable({ pageSize: 1 }, '/pets?page=2');
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'max');
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/pets?q=max'));
    await waitFor(() => expect(names()).toEqual(['Max']));
  });

  it('clicking a sortable header sorts ascending then toggles to descending', async () => {
    const { user } = renderTable();
    await user.click(screen.getByRole('button', { name: 'Age' }));
    expect(screen.getByTestId('location')).toHaveTextContent('sort=age%3Aasc');
    expect(names()).toEqual(['bella', 'Max', 'Charlie']);
    await user.click(screen.getByRole('button', { name: 'Age' }));
    expect(screen.getByTestId('location')).toHaveTextContent('sort=age%3Adesc');
    expect(names()).toEqual(['Charlie', 'Max', 'bella']);
    expect(screen.queryByRole('button', { name: 'Note' })).not.toBeInTheDocument();
  });

  it('pages through rows with the page number kept in the URL', async () => {
    const { user } = renderTable({ pageSize: 2, defaultSort: { key: 'name', direction: 'asc' } });
    expect(names()).toEqual(['bella', 'Charlie']);
    await user.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(screen.getByTestId('location')).toHaveTextContent('page=2');
    expect(names()).toEqual(['Max']);
    await user.click(screen.getByRole('button', { name: 'Go to previous page' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/pets\?sort|^\/pets$/);
    expect(names()).toEqual(['bella', 'Charlie']);
  });

  it('clamps an out-of-range page to the last one', () => {
    renderTable({ pageSize: 2, defaultSort: { key: 'name', direction: 'asc' } }, '/pets?page=9');
    expect(names()).toEqual(['Max']);
  });

  it('shows the empty message when the search matches nothing', () => {
    renderTable({}, '/pets?q=zzz');
    expect(screen.getByTestId('pets-empty')).toHaveTextContent('No pets yet');
    expect(screen.queryByTestId('pet-row')).not.toBeInTheDocument();
  });

  it('navigates when a linked row is clicked or activated with Enter', async () => {
    const { user } = renderTable({ rowHref: (p) => `/pets/${p.id}` });
    await user.click(screen.getByText('Max'));
    expect(screen.getByTestId('location')).toHaveTextContent('/pets/p1');
  });

  it('opens a linked row from the keyboard', async () => {
    const { user } = renderTable({ rowHref: (p) => `/pets/${p.id}` });
    screen.getAllByTestId('pet-row')[1]?.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('location')).toHaveTextContent('/pets/p2');
  });

  it('renders rows without links as plain rows and shows the toolbar without search', () => {
    renderTable({ searchText: undefined, toolbar: <button type="button">Add pet</button> });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add pet' })).toBeInTheDocument();
    expect(screen.getAllByTestId('pet-row')[0]).not.toHaveClass('linked');
  });

  it('renders phone cards that link to the row on a phone', async () => {
    setPhone(true);
    const { user } = renderTable({
      rowHref: (p) => `/pets/${p.id}`,
      phoneCard: (p) => <span>{`Card ${p.name}`}</span>,
    });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('pet-row')).toHaveLength(3);
    await user.click(screen.getByRole('link', { name: 'Card bella' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/pets/p2');
  });

  it('renders unlinked phone cards when there is no row link', () => {
    setPhone(true);
    renderTable({ phoneCard: (p) => <span>{`Card ${p.name}`}</span> });
    expect(screen.getByText('Card Max')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('falls back to the table on a phone when no card renderer is given', () => {
    setPhone(true);
    renderTable();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('offers search only on lists longer than a screenful of rows, or while a query is set', () => {
    const table = { searchText: () => '', total: undefined, rows: 7, query: '' };
    expect(worthSearching(table, 7)).toBe(false);
    expect(worthSearching({ ...table, rows: 8 }, 7)).toBe(true);
    expect(worthSearching({ ...table, query: 'max' }, 7)).toBe(true);
    expect(worthSearching({ ...table, total: 3 }, 7)).toBe(true);
    expect(worthSearching({ ...table, searchText: undefined, rows: 50 }, 7)).toBe(false);
  });
});
