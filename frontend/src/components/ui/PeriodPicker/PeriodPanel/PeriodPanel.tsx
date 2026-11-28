import 'react-day-picker/style.css';
import './PeriodPanel.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import MenuList from '@mui/material/MenuList';
import Typography from '@mui/material/Typography';
import { DayPicker, type DateRange } from 'react-day-picker';
import { usePhone } from '../../../../lib/usePhone';
import { QUICK_RANGES } from '../PeriodPicker.constants';
import { dayOf, isoOf, rangeText } from '../PeriodPicker.helpers';
import type { Props } from './PeriodPanel.types';

export function PeriodPanel({ dates, active, maxDay, testId, onQuick, onApply, onClose }: Props) {
  const phone = usePhone();
  const [range, setRange] = useState<DateRange | undefined>({ from: dayOf(dates.from), to: dayOf(dates.to) });
  const chosen = range?.from && range.to ? { from: isoOf(range.from), to: isoOf(range.to) } : null;
  return (
    <div className="period-picker-panel" role="dialog" aria-label="Period" data-testid={`${testId}-panel`}>
      <MenuList className="quick" aria-label="Quick ranges">
        {QUICK_RANGES.map((quick) => (
          <MenuItem
            key={quick.key}
            selected={quick.key === active}
            onClick={() => onQuick(quick)}
            data-testid={`${testId}-period-${quick.key}`}
          >
            {quick.label}
          </MenuItem>
        ))}
      </MenuList>
      <div className="calendar" data-testid={`${testId}-dates`}>
        <DayPicker
          mode="range"
          numberOfMonths={phone ? 1 : 2}
          selected={range}
          onSelect={setRange}
          defaultMonth={dayOf(dates.to)}
          endMonth={dayOf(maxDay)}
          disabled={{ after: dayOf(maxDay) }}
          weekStartsOn={1}
        />
        <div className="foot">
          <Typography variant="body2" className="period-panel-range" data-testid={`${testId}-chosen`}>
            {chosen ? rangeText(chosen) : 'Choose the first and the last day'}
          </Typography>
          <div className="actions">
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="contained"
              disabled={chosen === null}
              onClick={() => chosen && onApply(chosen)}
              data-testid={`${testId}-apply`}
            >
              Apply
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
