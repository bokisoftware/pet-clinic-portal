import './ShellNav.css';
import Badge from '@mui/material/Badge';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import { NavLink } from 'react-router';
import clsx from 'clsx';
import type { NavItem } from '../AppShell';

export type Props = {
  nav: NavItem[];
  rail: boolean;
  large: boolean;
  onNavigate: () => void;
};

export function ShellNav({ nav, rail, large, onNavigate }: Props) {
  return (
    <List component="nav" aria-label="Portal navigation" className="shell-nav" disablePadding>
      {nav.map((item) => (
        <Tooltip key={item.to} title={rail ? item.label : ''} placement="right">
          <ListItemButton
            component={NavLink}
            to={item.to}
            onClick={onNavigate}
            className={clsx('shell-nav-item', large && 'shell-large')}
            data-testid={item.testId}
          >
            <ListItemIcon className="shell-nav-icon">
              <Badge
                badgeContent={item.badge}
                color="error"
                invisible={!item.badge}
                data-testid={`${item.testId}-badge`}
              >
                {item.icon}
              </Badge>
            </ListItemIcon>
            <ListItemText primary={item.label} className="shell-nav-label" />
          </ListItemButton>
        </Tooltip>
      ))}
    </List>
  );
}
