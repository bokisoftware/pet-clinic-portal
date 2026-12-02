import './PatientDialogs.css';
import { useNavigate } from 'react-router';
import { appUrl, vetPath } from '../../../../../app/paths';
import { NewConversationSheet } from '../../../../../components/messaging/NewConversationSheet';
import { RecordFormDialog } from '../../../../../components/records/RecordFormDialog';
import { PatientEditDialog } from '../../../components/PatientEditDialog';
import { ClientInviteDialog } from '../../../components/ClientInviteDialog';
import { VetBookingDialog } from '../../../components/VetBookingDialog';
import { VET_RECORD_KINDS } from '../../../lib/patientRecords';
import { RecordImportSheet } from '../RecordImportSheet';
import { importedNotice } from '../PatientDetailPage';
import type { Patient } from '../../../../../api/generated';
import type { PatientSheets } from '../PatientDetailPage';

export type Props = { patient: Patient; sheets: PatientSheets; onNotice: (notice: string) => void };

export function PatientDialogs({ patient, sheets, onNotice }: Props) {
  const navigate = useNavigate();
  const { pet, owner } = patient;
  const { adding, importing, booking, messaging, inviting, editing, invite } = sheets;
  return (
    <div className="patient-dialogs">
      <PatientEditDialog key={editing.key} open={editing.open} pet={pet} onClose={editing.hide} />
      <RecordFormDialog
        kinds={VET_RECORD_KINDS}
        canRefine
        species={pet.species}
        key={adding.key}
        open={adding.open}
        petId={pet.id}
        onClose={adding.hide}
      />
      <RecordImportSheet
        key={importing.key}
        open={importing.open}
        petId={pet.id}
        onClose={importing.hide}
        onImported={(count) => onNotice(importedNotice(count))}
      />
      <VetBookingDialog
        key={booking.key}
        open={booking.open}
        patient={patient}
        onClose={booking.hide}
        onBooked={(appointment) => void navigate(vetPath.appointment(appointment.id))}
      />
      <NewConversationSheet
        key={messaging.key}
        open={messaging.open}
        title={`Message ${owner.displayName}`}
        pets={[{ id: pet.id, name: pet.name }]}
        petId={pet.id}
        ownerId={owner.id}
        onClose={messaging.hide}
        onStarted={(started) => void navigate(vetPath.conversation(started.conversation.id))}
      />
      <ClientInviteDialog
        key={inviting.key}
        open={inviting.open}
        ownerName={owner.displayName}
        link={invite.data ? appUrl(invite.data.path) : null}
        pending={invite.isPending}
        error={invite.error}
        onClose={inviting.hide}
        onCopied={() => {
          inviting.hide();
          onNotice('Invite link copied');
        }}
      />
    </div>
  );
}
