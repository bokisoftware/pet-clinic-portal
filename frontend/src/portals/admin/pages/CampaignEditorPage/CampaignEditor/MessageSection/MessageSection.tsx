import './MessageSection.css';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { MAX_LENGTH } from '../../CampaignEditorPage';
import type { TextFieldName } from '../CampaignEditor';
import type { CampaignForm } from '../CampaignEditor';

export type Props = { form: CampaignForm };

export function MessageSection({ form }: Props) {
  const { values, errors, set, setText } = form;

  const field = (key: TextFieldName, label: string, placeholder?: string) => (
    <TextField
      label={label}
      value={values[key]}
      onChange={(event) => setText(key, event.target.value)}
      error={errors[key] !== undefined}
      helperText={errors[key]}
      {...(placeholder ? { placeholder } : {})}
      fullWidth
      slotProps={{
        inputLabel: placeholder ? { shrink: true } : {},
        htmlInput: { maxLength: MAX_LENGTH[key], 'data-testid': `campaign-${key}-input` },
      }}
    />
  );

  return (
    <div className="message-section">
      {field('name', 'Name')}
      <Stack className="channels">
        <Stack direction="row" className="switches">
          <FormControlLabel
            control={
              <Switch
                checked={values.inApp}
                onChange={(event) => set({ inApp: event.target.checked })}
                slotProps={{ input: { 'aria-label': 'In-app message' } }}
                data-testid="campaign-in-app-switch"
              />
            }
            label="In-app message"
          />
          <FormControlLabel
            control={
              <Switch
                checked={values.email}
                onChange={(event) => set({ email: event.target.checked })}
                slotProps={{ input: { 'aria-label': 'Email' } }}
                data-testid="campaign-email-switch"
              />
            }
            label="Email"
          />
        </Stack>
        {errors.channels && <FormHelperText error>{errors.channels}</FormHelperText>}
      </Stack>
      {field('subject', 'Subject')}
      <TextField
        label="Message"
        value={values.body}
        onChange={(event) => set({ body: event.target.value })}
        error={errors.body !== undefined}
        helperText={errors.body}
        multiline
        minRows={6}
        maxRows={16}
        fullWidth
        slotProps={{ htmlInput: { maxLength: MAX_LENGTH.body, 'data-testid': 'campaign-body-input' } }}
      />
      <Stack direction="row" className="cta">
        {field('ctaLabel', 'Button label')}
        {field('ctaUrl', 'Button link', '/portal/… or https://…')}
      </Stack>
    </div>
  );
}
