import './RecordCategoryView.css';
import type { ReactNode } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import clsx from 'clsx';
import { useSearchParams } from 'react-router';
import type { PetRecord } from '../../api/generated/portal';
import { isCategoryId, RECORD_CATEGORIES } from '../../lib/records';
import { EmptyState } from '../EmptyState';

type Props = {
  records: PetRecord[];
  renderList: (records: PetRecord[]) => ReactNode;
  actions?: ReactNode | undefined;
  className?: string | undefined;
};

const ALL = 'all';

export function RecordCategoryView({ records, renderList, actions, className }: Props) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('category');
  const selected = isCategoryId(requested) ? requested : null;
  const groups = RECORD_CATEGORIES.map((category) => ({
    category,
    records: records.filter((record) => category.kinds.includes(record.kind)),
  })).filter((group) => group.records.length > 0);
  const shown = selected ? groups.filter((group) => group.category.id === selected) : groups;

  function onCategory(value: string | null) {
    if (value === null) return;
    const next = new URLSearchParams(params);
    if (value === ALL) next.delete('category');
    else next.set('category', value);
    setParams(next, { replace: true });
  }

  return (
    <Stack className={clsx('record-category-view', className)} data-testid="record-categories">
      <Stack direction="row" className="toolbar">
        <ToggleButtonGroup
          exclusive
          size="small"
          value={selected ?? ALL}
          onChange={(_, value: string | null) => onCategory(value)}
          aria-label="Record category"
          className="categories"
          data-testid="record-category-filter"
        >
          <ToggleButton value={ALL} data-testid="record-category-all">
            All
          </ToggleButton>
          {groups.map(({ category, records: inCategory }) => (
            <ToggleButton
              key={category.id}
              value={category.id}
              data-testid={`record-category-${category.id}`}
            >
              {category.label}
              <Typography component="span" variant="body2" className="count">
                {inCategory.length}
              </Typography>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {actions}
      </Stack>
      {shown.length === 0 && (
        <Paper variant="outlined" className="empty">
          <EmptyState message="No records" testId="record-timeline-empty" />
        </Paper>
      )}
      {selected && shown[0] && (
        <Paper variant="outlined" className="single">
          {renderList(shown[0].records)}
        </Paper>
      )}
      {!selected &&
        shown.map(({ category, records: inCategory }) => (
          <Accordion
            key={category.id}
            defaultExpanded
            disableGutters
            variant="outlined"
            className="group"
            data-testid="record-group"
            data-category={category.id}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />} className="group-head">
              <Typography variant="subtitle1" component="h3">
                {category.label}
              </Typography>
              <Typography variant="body2" className="count">
                {inCategory.length}
              </Typography>
            </AccordionSummary>
            <AccordionDetails className="group-body">{renderList(inCategory)}</AccordionDetails>
          </Accordion>
        ))}
    </Stack>
  );
}
