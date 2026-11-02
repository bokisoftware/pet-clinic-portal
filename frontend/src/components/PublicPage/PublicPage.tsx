import './PublicPage.css';
import type { ReactNode } from 'react';
import Card from '@mui/material/Card';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import PetsIcon from '@mui/icons-material/PetsOutlined';
import clsx from 'clsx';

type Props = {
  className: string;
  testId: string;
  width?: 'xs' | 'sm' | 'md' | undefined;
  layout?: 'form' | 'document' | undefined;
  brand?: string | null | undefined;
  children: ReactNode;
};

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
