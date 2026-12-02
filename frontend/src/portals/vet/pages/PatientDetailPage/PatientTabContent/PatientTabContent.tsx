import './PatientTabContent.css';
import { PetAbout } from '../../../../../components/pets/PetAbout';
import { FileGallery } from '../../../../../components/files/FileGallery';
import { QueryView } from '../../../../../components/ui/QueryView';
import { PatientAppointments } from '../PatientAppointments';
import { PatientInvoices } from '../PatientInvoices';
import { PatientOverview } from '../PatientOverview';
import { PatientRecords } from '../PatientRecords';
import type { Patient } from '../../../../../api/generated';
import type { PatientQueries, PatientTab } from '../PatientDetailPage';

export type Props = {
  tab: PatientTab;
  petId: string;
  patient: Patient;
  queries: PatientQueries;
  timeZone: string | undefined;
  onEdit: () => void;
};

export function PatientTabContent({ tab, petId, patient, queries, timeZone, onEdit }: Props) {
  const { records, appointments } = queries;
  return (
    <div className="patient-tab-content">
      {(tab === 'overview' || tab === 'records') && (
        <QueryView query={records} loading="Loading records" error="Records could not be loaded.">
          {(loadedRecords) =>
            tab === 'overview' ? (
              <PatientOverview
                petId={petId}
                records={loadedRecords}
                appointments={appointments.data ?? (appointments.isError ? [] : undefined)}
                timeZone={timeZone}
              />
            ) : (
              <PatientRecords records={loadedRecords} />
            )
          }
        </QueryView>
      )}
      {tab === 'appointments' && (
        <QueryView
          query={appointments}
          loading="Loading appointments"
          error="Appointments could not be loaded."
        >
          {(loadedAppointments) => (
            <PatientAppointments appointments={loadedAppointments} timeZone={timeZone} />
          )}
        </QueryView>
      )}
      {tab === 'invoices' && <PatientInvoices petId={petId} />}
      {tab === 'files' && <FileGallery scope={{ petId }} canDelete={() => true} />}
      {tab === 'about' && <PetAbout pet={patient.pet} owner={patient.owner} onEdit={onEdit} />}
    </div>
  );
}
