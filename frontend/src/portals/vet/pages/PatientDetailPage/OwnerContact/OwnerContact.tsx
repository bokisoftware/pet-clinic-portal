import './OwnerContact.css';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import type { Props } from './OwnerContact.types';

export function OwnerContact({ owner }: Props) {
  return (
    <Box component="span" className="owner-contact">
      <Box component="span">{owner.displayName}</Box>
      <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`} className="contact">
        {owner.phone}
      </Link>
      <Link href={`mailto:${owner.email}`} className="contact">
        {owner.email}
      </Link>
    </Box>
  );
}
