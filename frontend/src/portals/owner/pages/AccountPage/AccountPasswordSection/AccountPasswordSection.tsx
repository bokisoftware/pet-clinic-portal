import './AccountPasswordSection.css';
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { errorMessage, fieldErrorsOf } from '../../../../../api/problems';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { useMutation } from '@tanstack/react-query';
import { changePasswordMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { setSession } from '../../../../../auth/store';
import type { Errors, PasswordResult } from './AccountPasswordSection.types';
import { MIN_LENGTH } from './AccountPasswordSection.constants';

export function AccountPasswordSection() {
  const change = useMutation({
    ...changePasswordMutation(),
    onSuccess: (session) => setSession(session.accessToken, session.user),
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<PasswordResult | null>(null);
  const canSubmit = Boolean(currentPassword && newPassword && confirm) && !change.isPending;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setResult(null);
    const local: Errors = {};
    if (newPassword.length < MIN_LENGTH) local.newPassword = `At least ${MIN_LENGTH} characters`;
    if (confirm !== newPassword) local.confirm = 'Does not match';
    setErrors(local);
    if (Object.keys(local).length > 0) return;
    try {
      await change.mutateAsync({ body: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
      setResult({ ok: true, message: 'Password changed' });
    } catch (err) {
      const fields: Errors = {};
      for (const detail of fieldErrorsOf(err)) {
        if (detail.path === 'currentPassword' || detail.path === 'newPassword')
          fields[detail.path] = detail.message;
      }
      setErrors(fields);
      if (Object.keys(fields).length === 0) {
        setResult({
          ok: false,
          message: errorMessage(err, 'Password could not be changed.'),
        });
      }
    }
  }

  return (
    <SettingsSection id="password" title="Password">
      <Box
        component="form"
        className="account-password-section"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <TextField
          label="Current password"
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          error={Boolean(errors.currentPassword)}
          helperText={errors.currentPassword}
          autoComplete="current-password"
          slotProps={{ htmlInput: { 'data-testid': 'current-password-input' } }}
        />
        <TextField
          label="New password"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          error={Boolean(errors.newPassword)}
          helperText={errors.newPassword}
          autoComplete="new-password"
          slotProps={{ htmlInput: { 'data-testid': 'new-password-input' } }}
        />
        <TextField
          label="Repeat new password"
          type="password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={Boolean(errors.confirm)}
          helperText={errors.confirm}
          autoComplete="new-password"
          slotProps={{ htmlInput: { 'data-testid': 'confirm-password-input' } }}
        />
        {result && (
          <Alert severity={result.ok ? 'success' : 'error'} data-testid="password-result">
            {result.message}
          </Alert>
        )}
        <Button
          type="submit"
          variant="outlined"
          className="submit"
          disabled={!canSubmit}
          data-testid="change-password-button"
        >
          {change.isPending ? 'Changing' : 'Change password'}
        </Button>
      </Box>
    </SettingsSection>
  );
}
