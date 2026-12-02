import './TodayStats.css';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router';
import type { ReactNode } from 'react';

type Stat = { id: string; label: string; value: number | undefined; to: string; icon: ReactNode };

export type Props = { stats: Stat[] };

export function TodayStats({ stats }: Props) {
  return (
    <ul className="today-stats" aria-label="Summary" data-testid="today-stats">
      {stats.map((stat) => (
        <li key={stat.id}>
          <ButtonBase component={Link} to={stat.to} className="stat" data-testid={`today-stat-${stat.id}`}>
            <span className="icon" aria-hidden="true">
              {stat.icon}
            </span>
            <span className="text">
              <Typography component="span" className="value">
                {stat.value ?? '–'}
              </Typography>
              <Typography component="span" variant="body2" className="label">
                {stat.label}
              </Typography>
            </span>
          </ButtonBase>
        </li>
      ))}
    </ul>
  );
}
