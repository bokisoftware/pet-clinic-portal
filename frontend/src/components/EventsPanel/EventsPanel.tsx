import './EventsPanel.css';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { formatTime } from '../../lib/format';
import { useQuery } from '@tanstack/react-query';
import { listDemoEventsOptions } from '../../api/generated/portal/@tanstack/react-query.gen';
import type { Tone } from '../../lib/status';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { LoadingState } from '../LoadingState';
import { StatusDot } from '../StatusDot';

type Props = { open: boolean; onClose: () => void };

type EventStatus = 'published' | 'pending' | 'failed';

const STATUS: Record<EventStatus, { label: string; tone: Tone }> = {
  published: { label: 'Published', tone: 'success' },
  pending: { label: 'Waiting for Kafka', tone: 'warning' },
  failed: { label: 'Gave up', tone: 'error' },
};

const EVENTS_REFRESH_MS = 3000;

export function EventsPanel({ open, onClose }: Props) {
  const events = useQuery({
    ...listDemoEventsOptions(),
    enabled: open,
    refetchInterval: EVENTS_REFRESH_MS,
    select: (page) => page.items,
  });

  return (
    <Drawer anchor="right" open={open} onClose={onClose} classes={{ paper: 'events-panel' }}>
      <Stack direction="row" className="head">
        <Typography variant="h6" component="h2">
          Under the hood
        </Typography>
        <IconButton aria-label="Close under the hood" onClick={onClose} data-testid="events-close">
          <CloseIcon />
        </IconButton>
      </Stack>
      <Typography variant="body2" className="intro">
        Every change in your demo clinic writes an event to the outbox in the same transaction. A relay
        publishes it to Kafka, where billing and insights pick it up. This list refreshes by itself.
      </Typography>
      {events.isPending ? (
        <LoadingState />
      ) : events.isError ? (
        <ErrorState message="The events could not be loaded." onRetry={() => void events.refetch()} />
      ) : events.data.length === 0 ? (
        <EmptyState
          message="No events yet. Book a visit or send a message, then look again."
          testId="events-empty"
        />
      ) : (
        <List disablePadding className="events" data-testid="events-list">
          {events.data.map((event) => (
            <ListItem key={event.id} disableGutters className="event" data-testid="event-row">
              <Stack direction="row" className="top">
                <Typography variant="body2" className="type">
                  {event.type}
                </Typography>
                <Typography variant="body2" className="time">
                  {formatTime(event.createdAt)}
                </Typography>
              </Stack>
              <Stack direction="row" className="bottom">
                <StatusDot
                  label={STATUS[event.status].label}
                  tone={STATUS[event.status].tone}
                  testId="event-status"
                />
                <Typography variant="body2" className="topic">
                  {event.topic}
                </Typography>
              </Stack>
              {event.traceId && (
                <Typography variant="body2" className="trace" data-testid="event-trace">
                  trace {event.traceId}
                </Typography>
              )}
            </ListItem>
          ))}
        </List>
      )}
    </Drawer>
  );
}
