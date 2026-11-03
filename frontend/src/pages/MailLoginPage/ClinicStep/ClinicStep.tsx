import './ClinicStep.css';
import { useState, type FormEvent } from 'react';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { clinicSlugFrom } from '../clinicSlug';

type Props = {
  initial: string;
  error: string | null;
  onClinic: (slug: string) => void;
};

export function ClinicStep({ initial, error, onClinic }: Props) {
  const [value, setValue] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const message = problem ?? error;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const slug = clinicSlugFrom(value);
    if (!slug) {
      setProblem('Enter the address of your clinic’s portal.');
      return;
    }
    setProblem(null);
    onClinic(slug);
  }

  return (
    <form className="clinic-step" onSubmit={submit} noValidate data-testid="mail-clinic-step">
      <TextField
        label="Your clinic"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setProblem(null);
        }}
        error={message !== null}
        helperText={
          message ?? 'The name in your clinic’s portal address, like north-paws, or the whole link.'
        }
        autoComplete="off"
        fullWidth
        slotProps={{ htmlInput: { maxLength: 300, 'data-testid': 'mail-clinic-input' } }}
      />
      <Button type="submit" variant="contained" fullWidth className="submit" data-testid="mail-clinic-button">
        Continue
      </Button>
    </form>
  );
}
