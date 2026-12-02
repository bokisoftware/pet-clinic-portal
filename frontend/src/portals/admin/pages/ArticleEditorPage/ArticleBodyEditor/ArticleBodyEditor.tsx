import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { useAiFeature } from '../../../../../hooks/useAiFeature';
import './ArticleBodyEditor.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { bodyBlocks } from '../../../../../utils/articleBody';
import type { ChangeEvent, Ref } from 'react';

export type Mode = 'write' | 'preview';

export type Props = {
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onBlur: () => void;
  inputRef: Ref<HTMLInputElement>;
  error?: string | undefined;
  canDraft: boolean;
  drafting: boolean;
  draftError: string | null;
  onDraft: () => void;
};

export function ArticleBodyEditor({
  value,
  onChange,
  onBlur,
  inputRef,
  error,
  canDraft,
  drafting,
  draftError,
  onDraft,
}: Props) {
  const [mode, setMode] = useState<Mode>('write');
  const blocks = bodyBlocks(value);

  const draftsOn = useAiFeature('article_drafts');
  return (
    <Stack className="article-body-editor">
      <Stack direction="row" className="toolbar">
        <ToggleButtonGroup
          exclusive
          size="small"
          value={mode}
          onChange={(_, next: Mode | null) => next && setMode(next)}
          aria-label="Body view"
        >
          <ToggleButton value="write" data-testid="body-write-toggle">
            Write
          </ToggleButton>
          <ToggleButton value="preview" data-testid="body-preview-toggle">
            Preview
          </ToggleButton>
        </ToggleButtonGroup>
        {draftsOn && (
          <>
            <Button
              startIcon={<SparkIcon />}
              variant="outlined"
              size="small"
              disabled={!canDraft || drafting}
              onClick={onDraft}
              data-testid="draft-article-button"
            >
              {drafting ? 'Drafting…' : 'Draft'}
            </Button>
          </>
        )}
      </Stack>
      {draftError && (
        <Alert severity="error" data-testid="draft-article-error">
          {draftError}
        </Alert>
      )}
      {mode === 'write' ? (
        <TextField
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          inputRef={inputRef}
          label="Body"
          fullWidth
          multiline
          minRows={18}
          disabled={drafting}
          error={Boolean(error)}
          helperText={error}
          slotProps={{ htmlInput: { 'data-testid': 'article-body-input' } }}
        />
      ) : (
        <Stack className="preview" data-testid="article-preview">
          {blocks.length === 0 && (
            <Typography variant="body2" className="empty">
              Nothing to preview.
            </Typography>
          )}
          {blocks.map((block, index) =>
            block.kind === 'list' ? (
              <List key={index} className="bullets" disablePadding>
                {block.items.map((item, itemIndex) => (
                  <ListItem key={itemIndex} className="bullet" disableGutters>
                    <Typography variant="body1">{item}</Typography>
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography key={index} variant="body1" className="paragraph">
                {block.text}
              </Typography>
            ),
          )}
        </Stack>
      )}
    </Stack>
  );
}
