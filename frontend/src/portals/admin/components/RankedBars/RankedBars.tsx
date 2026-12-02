import './RankedBars.css';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { cssVars } from '../../../../lib/cssVars';
import { formatNumber } from '../../../../utils/format';

export type RankedItem = { key: string; label: string; count: number; share: number };

export type Props = {
  items: RankedItem[];
  label: string;
  testId: string;
  formatShare: (share: number) => string;
};

export function RankedBars({ items, label, testId, formatShare }: Props) {
  const top = Math.max(0, ...items.map((item) => item.count));
  return (
    <List disablePadding className="ranked-bars" aria-label={label} data-testid={testId}>
      {items.map((item) => (
        <ListItem key={item.key} disableGutters className="row" data-testid={`${testId}-row`}>
          <Typography variant="body2" className="name">
            {item.label}
          </Typography>
          <Typography variant="body2" className="value">
            {formatNumber(item.count)} · {formatShare(item.share)}
          </Typography>
          <Box className="track">
            <Box
              className="fill"
              ref={cssVars({ '--fill': `${top === 0 ? 0 : Math.max(1, (item.count / top) * 100)}%` })}
            />
          </Box>
        </ListItem>
      ))}
    </List>
  );
}
