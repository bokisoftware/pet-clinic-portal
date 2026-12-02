import './PetTabContent.css';
import { FileGallery } from '../../../../../components/files/FileGallery';
import { QueryView } from '../../../../../components/ui/QueryView';
import { PetAbout } from '../../../../../components/pets/PetAbout';
import { PetAppointments } from '../PetAppointments';
import { PetInvoices } from '../PetInvoices';
import { PetOverview } from '../PetOverview';
import { PetRecords } from '../PetRecords';
import type { Pet } from '../../../../../api/generated';
import type { PetQueries, PetTab } from '../PetDetailPage';

export type Props = {
  tab: PetTab;
  pet: Pet;
  queries: PetQueries;
  timeZone: string | undefined;
  userId: string | undefined;
  onEdit: () => void;
};

export function PetTabContent({ tab, pet, queries, timeZone, userId, onEdit }: Props) {
  const petId = pet.id;
  return (
    <div className="pet-tab-content">
      {(tab === 'overview' || tab === 'records') && (
        <QueryView query={queries.records} loading="Loading records" error="Records could not be loaded.">
          {(records) =>
            tab === 'overview' ? (
              <PetOverview petId={petId} records={records} />
            ) : (
              <PetRecords petId={petId} records={records} />
            )
          }
        </QueryView>
      )}
      {tab === 'appointments' && (
        <QueryView
          query={queries.appointments}
          loading="Loading appointments"
          error="Appointments could not be loaded."
        >
          {(appointments) => <PetAppointments pet={pet} appointments={appointments} timeZone={timeZone} />}
        </QueryView>
      )}
      {tab === 'invoices' && <PetInvoices petId={petId} />}
      {tab === 'files' && (
        <FileGallery scope={{ petId }} canDelete={(file) => file.uploadedByUserId === userId} />
      )}
      {tab === 'about' && <PetAbout pet={pet} onEdit={onEdit} editLabel="Rename" />}
    </div>
  );
}
