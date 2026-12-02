import './DataTableCards.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import { Link } from 'react-router';
import type { ReactNode } from 'react';

export type Props<T> = {
  rows: T[];
  getRowId: (row: T) => string;
  rowHref?: ((row: T) => string) | undefined;
  rowTestId?: string | undefined;
  card: (row: T) => ReactNode;
};

export function DataTableCards<T>({ rows, getRowId, rowHref, rowTestId, card }: Props<T>) {
  return (
    <Stack className="cards">
      {rows.map((row) => (
        <Card key={getRowId(row)} className="card" data-testid={rowTestId}>
          {rowHref ? (
            <CardActionArea component={Link} to={rowHref(row)} className="card-action">
              {card(row)}
            </CardActionArea>
          ) : (
            <Stack className="card-action">{card(row)}</Stack>
          )}
        </Card>
      ))}
    </Stack>
  );
}
