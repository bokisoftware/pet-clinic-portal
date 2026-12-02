import './ChartCard.css';
import { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import BarChartIcon from '@mui/icons-material/BarChart';
import TableRowsOutlinedIcon from '@mui/icons-material/TableRowsOutlined';
import clsx from 'clsx';
import { EmptyState } from '../../../../components/ui/EmptyState';

import { keepUnitsTogether } from '../../text/keepTogether';
import type { ReactNode } from 'react';

type ChartTable = { columns: string[]; rows: { key: string; cells: string[] }[] };

export type Props = {
  figure: string;
  title: string;
  aside?: string | undefined;
  highlighted: boolean;
  wide?: boolean | undefined;
  empty: string | null;
  table: ChartTable;
  children: ReactNode;
};

export function ChartCard({
  figure,
  title,
  aside,
  highlighted,
  wide = false,
  empty,
  table,
  children,
}: Props) {
  const [showTable, setShowTable] = useState(false);
  const toggleLabel = showTable ? 'Show chart' : 'Show table';
  return (
    <Paper
      variant="outlined"
      component="section"
      className={clsx('chart-card', highlighted && 'highlighted', wide && 'wide')}
      data-figure={figure}
      data-testid={`chart-${figure}`}
    >
      <Stack direction="row" className="head">
        <Stack className="titles">
          <Typography variant="h6" component="h3">
            {title}
          </Typography>
          {aside && (
            <Typography variant="body2" className="aside">
              {keepUnitsTogether(aside)}
            </Typography>
          )}
        </Stack>
        {!empty && (
          <Tooltip title={toggleLabel} placement="left">
            <IconButton
              size="small"
              aria-label={toggleLabel}
              aria-pressed={showTable}
              onClick={() => setShowTable((value) => !value)}
              data-testid={`chart-${figure}-table-toggle`}
            >
              {showTable ? <BarChartIcon fontSize="small" /> : <TableRowsOutlinedIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      {empty && <EmptyState message={empty} testId={`chart-${figure}-empty`} />}
      {!empty && !showTable && children}
      {!empty && showTable && (
        <Stack className="table-scroll">
          <Table size="small" data-testid={`chart-${figure}-table`}>
            <TableHead>
              <TableRow>
                {table.columns.map((column, index) => (
                  <TableCell key={column} align={index === 0 ? 'left' : 'right'}>
                    {column}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {table.rows.map((row) => (
                <TableRow key={row.key}>
                  {row.cells.map((cell, index) => (
                    <TableCell key={table.columns[index] ?? index} align={index === 0 ? 'left' : 'right'}>
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Stack>
      )}
    </Paper>
  );
}
