import './RecordList.css';
import { Fragment } from 'react';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListSubheader from '@mui/material/ListSubheader';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { formatDate } from '../../../../lib/format';
import type { PetRecord } from '../../../../api/generated/portal';
import { RecordKindIcon } from '../../../../components/RecordKindIcon';
import { describeRecord, labFlag, RECORD_KIND_LABEL, recordDetails } from '../../../../lib/records';

type Props = {
  records: PetRecord[];
  groupByYear?: boolean;
  itemTestId?: string;
  testId?: string;
  className?: string;
};

function yearOf(record: PetRecord): string {
  return String(new Date(record.occurredAt).getFullYear());
}

export function RecordList({
  records,
  groupByYear = false,
  itemTestId = 'record-item',
  testId,
  className,
}: Props) {
  return (
    <List className={clsx('record-list', className)} disablePadding aria-label="Records" data-testid={testId}>
      {records.map((record, index) => {
        const year = yearOf(record);
        const previous = records[index - 1];
        const startsYear = groupByYear && (!previous || yearOf(previous) !== year);
        return (
          <Fragment key={record.id}>
            {startsYear && (
              <ListSubheader disableSticky disableGutters className="year">
                {year}
              </ListSubheader>
            )}
            <ListItem disableGutters className="item" data-testid={itemTestId} data-kind={record.kind}>
              <RecordKindIcon kind={record.kind} />
              <Stack className="body">
                <Stack direction="row" className="head">
                  <Typography variant="body1" className="text" data-testid="record-text">
                    {describeRecord(record)}
                  </Typography>
                  <Typography variant="body2" className="when">
                    {formatDate(record.occurredAt)}
                  </Typography>
                </Stack>
                <Typography variant="body2" className="kind">
                  {RECORD_KIND_LABEL[record.kind]}
                  {labFlag(record) && (
                    <Typography
                      component="span"
                      variant="body2"
                      className={clsx('flag', labFlag(record))}
                      data-testid="lab-flag"
                    >
                      {labFlag(record) === 'high' ? 'High' : 'Low'}
                    </Typography>
                  )}
                </Typography>
                {recordDetails(record).map((line) => (
                  <Typography key={line} variant="body2" className="detail">
                    {line}
                  </Typography>
                ))}
                {record.summary && (
                  <Typography variant="body2" className="summary" data-testid="record-summary">
                    {record.summary}
                  </Typography>
                )}
              </Stack>
            </ListItem>
          </Fragment>
        );
      })}
    </List>
  );
}
