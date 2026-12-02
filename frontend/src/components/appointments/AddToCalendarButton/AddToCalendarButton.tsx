import './AddToCalendarButton.css';
import { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import CalendarIcon from '@mui/icons-material/EventAvailableOutlined';
import { googleCalendarUrl, icsFile, outlookCalendarUrl } from '../../../utils/calendar';
import type { CalendarVisit } from '../../../utils/calendar';

const MENU_TEST_ID = { 'data-testid': 'add-to-calendar-menu' };

export type Props = { visit: CalendarVisit };

export function AddToCalendarButton({ visit }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);

  function download() {
    const file = icsFile(visit);
    close();
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `vet-visit-${visit.petName.toLowerCase()}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Tooltip title="Add to calendar">
        <IconButton
          size="small"
          aria-label="Add to calendar"
          aria-haspopup="menu"
          onClick={(event) => setAnchor(event.currentTarget)}
          data-testid="add-to-calendar-button"
        >
          <CalendarIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={close}
        slotProps={{ list: { className: 'add-to-calendar-menu', ...MENU_TEST_ID } }}
      >
        <MenuItem onClick={download} data-testid="calendar-ics">
          Apple or Outlook (.ics)
        </MenuItem>
        <MenuItem
          component="a"
          href={googleCalendarUrl(visit)}
          target="_blank"
          rel="noreferrer"
          onClick={close}
          data-testid="calendar-google"
        >
          Google Calendar
        </MenuItem>
        <MenuItem
          component="a"
          href={outlookCalendarUrl(visit)}
          target="_blank"
          rel="noreferrer"
          onClick={close}
          data-testid="calendar-outlook"
        >
          Outlook.com
        </MenuItem>
      </Menu>
    </>
  );
}
