import './PublicPage.css';
import Card from '@mui/material/Card';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router';
import { PUBLIC } from '../../../app/paths';
import PetsIcon from '@mui/icons-material/PetsOutlined';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export type Props = {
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
      {layout === 'form' && (
        <svg
          className="backdrop"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMaxYMax slice"
          aria-hidden="true"
          data-testid="public-backdrop"
        >
          <polygon className="band" points="900,900 1440,460 1440,540 1000,900" />
          <polygon className="field" points="1000,900 1440,540 1440,900" />
          <polygon className="stripe" points="1130,900 1440,646 1440,700 1196,900" />
        </svg>
      )}
      <Container maxWidth={width} className="content">
        <Card className="card">
          {brand !== null && (
            <Link component={RouterLink} to={PUBLIC.home} className="brand" data-testid="public-brand">
              <PetsIcon fontSize="small" />
              {brand}
            </Link>
          )}
          {children}
        </Card>
      </Container>
    </div>
  );
}
