import './NoPets.css';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import { Link as RouterLink } from 'react-router';
import { ownerPath } from '../../../../../app/paths';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import type { Props } from './NoPets.types';

export function NoPets({ clinicSlug }: Props) {
  return (
    <Paper variant="outlined" className="no-pets">
      <EmptyState
        message="Add a pet to ask about it"
        action={
          <Button
            variant="outlined"
            component={RouterLink}
            to={ownerPath.pets(clinicSlug)}
            data-testid="assistant-no-pets"
          >
            Add pet
          </Button>
        }
      />
    </Paper>
  );
}
