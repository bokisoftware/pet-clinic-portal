import './FilterSelect.css';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import clsx from 'clsx';
import { useSearchParams } from 'react-router';

export type FilterOption = { value: string; label: string };

type Props = { param: string; label: string; options: FilterOption[]; testId: string };

export function FilterSelect({ param, label, options, testId }: Props) {
  const [params, setParams] = useSearchParams();
  const raw = params.get(param) ?? '';
  const value = options.some((option) => option.value === raw) ? raw : '';

  function onChange(next: string) {
    const updated = new URLSearchParams(params);
    if (next) updated.set(param, next);
    else updated.delete(param);
    updated.delete('page');
    setParams(updated, { replace: true });
  }

  return (
    <Select
      className={clsx('filter-select', value && 'active')}
      size="small"
      variant="outlined"
      displayEmpty
      value={value}
      onChange={(event) => onChange(event.target.value)}
      renderValue={(selected) => options.find((option) => option.value === selected)?.label ?? label}
      inputProps={{ 'aria-label': label, 'data-testid': testId }}
    >
      <MenuItem value="">{`Any ${label.toLowerCase()}`}</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value} data-testid={`${testId}-option`}>
          {option.label}
        </MenuItem>
      ))}
    </Select>
  );
}
