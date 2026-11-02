import './ReviewStep.css';
import type { ReactNode } from 'react';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

type ReviewRow = { label: string; value: ReactNode; step: number };

type Props = { rows: ReviewRow[]; onEdit: (step: number) => void };

export function ReviewStep({ rows, onEdit }: Props) {
  return (
    <List className="review-step" disablePadding data-testid="booking-review">
      {rows.map((row) => (
        <ListItem key={row.label} className="row">
          <Stack className="text">
            <Typography variant="body2" className="label">
              {row.label}
            </Typography>
            <Typography variant="body1" className="value">
              {row.value}
            </Typography>
          </Stack>
          <Button size="small" onClick={() => onEdit(row.step)}>
            Change
          </Button>
        </ListItem>
      ))}
    </List>
  );
}
