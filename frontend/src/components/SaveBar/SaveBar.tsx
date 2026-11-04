import './SaveBar.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Slide from '@mui/material/Slide';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useBlocker } from 'react-router';
import { dirtyIdsOf, SaveBarContext, sameIds } from '../../lib/saveBar';
import type { SaveBarSection } from '../../lib/saveBar.types';
import type { Props } from './SaveBar.types';

export function SaveBar({ children }: Props) {
  const sections = useRef(new Map<string, SaveBarSection>());
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const dirty = dirtyIds.length > 0;

  const report = useCallback((id: string, section: SaveBarSection | null) => {
    if (section) sections.current.set(id, section);
    else sections.current.delete(id);
    const ids = dirtyIdsOf(sections.current);
    setDirtyIds((previous) => (sameIds(previous, ids) ? previous : ids));
  }, []);
  const api = useMemo(() => ({ report }), [report]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  async function saveAll() {
    setSaving(true);
    setFailed(false);
    let allSaved = true;
    for (const id of dirtyIdsOf(sections.current)) {
      const section = sections.current.get(id);
      if (section && !(await section.save())) allSaved = false;
    }
    setSaving(false);
    setFailed(!allSaved);
    if (allSaved) setSaved(true);
  }

  function discardAll() {
    for (const id of dirtyIdsOf(sections.current)) sections.current.get(id)?.discard();
    setFailed(false);
  }

  return (
    <SaveBarContext.Provider value={api}>
      {children}
      <Box className="save-bar-dock">
        <Slide direction="up" in={dirty} mountOnEnter unmountOnExit>
          <Paper className="save-bar" elevation={6} data-testid="save-bar">
            <Typography variant="body2" className="message">
              {failed ? 'Some changes could not be saved' : 'Unsaved changes'}
            </Typography>
            <Stack direction="row" className="buttons">
              <Button onClick={discardAll} disabled={saving} data-testid="save-bar-discard">
                Discard
              </Button>
              <Button
                variant="contained"
                onClick={() => void saveAll()}
                disabled={saving}
                data-testid="save-bar-save"
              >
                {saving ? 'Saving' : 'Save'}
              </Button>
            </Stack>
          </Paper>
        </Slide>
      </Box>
      <Snackbar
        open={saved}
        autoHideDuration={2500}
        onClose={() => setSaved(false)}
        message="Saved"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
      <Dialog open={blocker.state === 'blocked'} onClose={() => blocker.reset?.()} maxWidth="xs" fullWidth>
        <DialogTitle>Leave without saving?</DialogTitle>
        <DialogContent>
          <DialogContentText>Your changes on this page will be lost.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => blocker.reset?.()} data-testid="stay-button">
            Stay
          </Button>
          <Button color="error" onClick={() => blocker.proceed?.()} data-testid="leave-button">
            Leave
          </Button>
        </DialogActions>
      </Dialog>
    </SaveBarContext.Provider>
  );
}
