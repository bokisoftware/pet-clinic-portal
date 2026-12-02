import './AssistantHistory.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';

import { ErrorState } from '../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { groupByAge } from '../../../lib/historyGroups';
import type { AssistantConversation } from '../../../../../api/generated';

export type Props = {
  conversations: AssistantConversation[] | undefined;
  petNames: Record<string, string>;
  failed: boolean;
  activeId: string | undefined;
  disabled: boolean;
  onRetry: () => void;
  onNew: () => void;
  onOpen: (conversation: AssistantConversation) => void;
  onDelete: (conversation: AssistantConversation) => void;
};

export type MenuTarget = { anchor: HTMLElement; conversation: AssistantConversation };

export function AssistantHistory({
  conversations,
  petNames,
  failed,
  activeId,
  disabled,
  onRetry,
  onNew,
  onOpen,
  onDelete,
}: Props) {
  const [menu, setMenu] = useState<MenuTarget | null>(null);

  function remove() {
    if (!menu) return;
    const { conversation } = menu;
    setMenu(null);
    onDelete(conversation);
  }

  return (
    <Stack className="assistant-history" data-testid="assistant-history">
      <Button
        className="new-chat"
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={onNew}
        disabled={disabled}
        data-testid="assistant-new-chat"
      >
        New chat
      </Button>
      <Stack component="nav" aria-label="Past chats" className="groups">
        {failed && <ErrorState message="Your chats could not be loaded." onRetry={onRetry} />}
        {!failed && conversations === undefined && <LoadingState label="Loading chats" />}
        {!failed && conversations?.length === 0 && (
          <Typography variant="body2" className="empty" data-testid="assistant-history-empty">
            No chats yet
          </Typography>
        )}
        {!failed &&
          conversations !== undefined &&
          conversations.length > 0 &&
          groupByAge(conversations).map((group) => (
            <List
              key={group.label}
              dense
              disablePadding
              className="group"
              data-testid="assistant-history-group"
              subheader={
                <ListSubheader disableSticky disableGutters className="label">
                  {group.label}
                </ListSubheader>
              }
            >
              {group.items.map((conversation) => (
                <ListItem
                  key={conversation.id}
                  disablePadding
                  className="item"
                  secondaryAction={
                    <IconButton
                      size="small"
                      className="item-menu"
                      aria-label={`Actions for ${conversation.title}`}
                      disabled={disabled}
                      onClick={(event) =>
                        setMenu({
                          anchor: event.currentTarget.closest('li') ?? event.currentTarget,
                          conversation,
                        })
                      }
                      data-testid="assistant-history-menu"
                    >
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  }
                >
                  <ListItemButton
                    className="item-button"
                    selected={conversation.id === activeId}
                    disabled={disabled}
                    onClick={() => onOpen(conversation)}
                    data-testid="assistant-history-item"
                  >
                    <ListItemText
                      primary={conversation.title}
                      secondary={conversation.petId ? petNames[conversation.petId] : 'General'}
                      slotProps={{ primary: { className: 'title' }, secondary: { className: 'pet' } }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          ))}
      </Stack>
      <Menu
        anchorEl={menu?.anchor ?? null}
        open={menu !== null}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: 'assistant-history-menu' } }}
      >
        <MenuItem className="danger" onClick={remove} data-testid="assistant-delete-chat">
          Delete chat
        </MenuItem>
      </Menu>
    </Stack>
  );
}
