import './PublicPage.css';
import Card from '@mui/material/Card';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import PetsIcon from '@mui/icons-material/PetsOutlined';
import clsx from 'clsx';
import type { Props } from './PublicPage.types';

export function PublicPage({
  className,
  testId,
  width = 'xs',
  layout = 'form',
  brand = 'Pet Portal',
  children,
}: Props) {
  return (
    <div className={clsx('public-page', { document: layout === 'document' }, className)} data-testid={testId}>
      <Container maxWidth={width}>
        <Card className="card">
          {brand !== null && (
            <Typography className="brand" component="p">
              <PetsIcon fontSize="small" />
              {brand}
            </Typography>
          )}
          {children}
        </Card>
      </Container>
    </div>
  );
}
