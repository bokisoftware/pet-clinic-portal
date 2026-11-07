import './DraftInvoices.css';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router';
import { listInvoicesOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { vetPath } from '../../../../../app/paths';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { formatCents } from '../../../../../lib/format';
import { BILLING_PAGE_SIZE } from '../../../lib/invoices';

export function DraftInvoices() {
  const drafts = useQuery(
    listInvoicesOptions({ query: { status: 'draft', page: 1, pageSize: BILLING_PAGE_SIZE } }),
  );
  if (!drafts.data) return null;
  if (drafts.data.total === 0) return <EmptyState message="All invoices issued" />;
  return (
    <Stack className="draft-invoices">
      {drafts.data.items.slice(0, 5).map((invoice) => (
        <Stack direction="row" key={invoice.id} className="draft">
          <Typography variant="body2">{invoice.petName}</Typography>
          <Typography variant="body2" className="amount">
            {formatCents(invoice.totalCents, invoice.currency)}
          </Typography>
        </Stack>
      ))}
      <Link component={RouterLink} to={vetPath.billing('draft')} data-testid="drafts-link">
        All {drafts.data.total} drafts
      </Link>
    </Stack>
  );
}
