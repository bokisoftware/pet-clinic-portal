import './BookingWizard.css';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import clsx from 'clsx';
import { useMutation } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { createAppointmentMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { zCreateAppointmentBody } from '../../../../../api/generated/zod.gen';
import { errorMessage } from '../../../../../api/problems';
import { ownerPath } from '../../../../../app/paths';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { toAppointmentBody } from '../../../../../lib/booking';
import type { BookingValues } from '../../../../../lib/booking.types';
import { useBookingValues } from '../../../../../lib/useBookingValues';
import { BOOKING_STEPS } from '../../../lib/booking';
import { BookingStep } from '../BookingStep';
import { PET, REVIEW, VET } from '../BookAppointmentPage.constants';
import { initialPetId, stepsReady } from '../BookAppointmentPage.helpers';
import type { Props } from './BookingWizard.types';

export function BookingWizard({ clinicSlug, pets, staff, timeZone, today, duration }: Props) {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const create = useMutation(createAppointmentMutation());
  const appointmentsUrl = ownerPath.appointments(clinicSlug);
  const form = useForm<BookingValues>({
    defaultValues: {
      petId: initialPetId(pets, search.get('petId')),
      vetUserId: '',
      date: today,
      durationMinutes: duration,
      startsAt: '',
      reason: search.get('reason') ?? '',
    },
    resolver: bodyResolver(zCreateAppointmentBody, toAppointmentBody),
  });
  const values = useBookingValues(form.control);
  const [step, setStep] = useState(() => (search.get('petId') ? VET : PET));
  const ready = stepsReady(values);
  const reachable = (target: number) => ready.slice(0, target).every(Boolean);

  const book = form.handleSubmit((submitted) =>
    create.mutate(
      { body: toAppointmentBody(submitted) },
      { onSuccess: () => void navigate(appointmentsUrl), onError: () => form.setValue('startsAt', '') },
    ),
  );

  return (
    <Stack className="booking-wizard">
      <Stepper nonLinear activeStep={step} className="stepper">
        {BOOKING_STEPS.map((label, index) => (
          <Step
            key={label}
            className={clsx(index !== step && 'inactive')}
            completed={index < step && ready[index]}
          >
            <StepButton
              aria-label={`Step ${index + 1}: ${label}`}
              disabled={!reachable(index)}
              onClick={() => setStep(index)}
              data-testid={`booking-step-${label.toLowerCase()}`}
            >
              {label}
            </StepButton>
          </Step>
        ))}
      </Stepper>
      <Paper variant="outlined" className="step">
        <BookingStep
          step={step}
          form={form}
          values={values}
          pets={pets}
          staff={staff}
          clinicSlug={clinicSlug}
          timeZone={timeZone}
          onEdit={setStep}
        />
        {create.isError && (
          <Alert severity="error" className="error" data-testid="booking-error">
            {errorMessage(create.error, 'Booking failed. Try again.')}
          </Alert>
        )}
      </Paper>
      <Stack direction="row" className="footer">
        {step > PET ? (
          <Button variant="outlined" onClick={() => setStep(step - 1)} data-testid="booking-back-button">
            Back
          </Button>
        ) : (
          <Button variant="outlined" component={RouterLink} to={appointmentsUrl}>
            Cancel
          </Button>
        )}
        {step < REVIEW ? (
          <Button
            variant="contained"
            disabled={!ready[step]}
            onClick={() => setStep(step + 1)}
            data-testid="booking-next-button"
          >
            Continue
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={!ready.every(Boolean) || create.isPending}
            onClick={() => void book()}
            data-testid="book-button"
          >
            {create.isPending ? 'Booking' : 'Book visit'}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
