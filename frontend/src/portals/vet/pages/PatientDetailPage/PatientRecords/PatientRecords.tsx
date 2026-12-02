import './PatientRecords.css';
import { RecordCategoryView } from '../../../../../components/records/RecordCategoryView';
import { RecordList } from '../../../components/RecordList';
import type { PetRecord } from '../../../../../api/generated';

export type Props = { records: PetRecord[] };

export function PatientRecords({ records }: Props) {
  return (
    <RecordCategoryView
      className="patient-records"
      records={records}
      renderList={(inCategory) => <RecordList records={inCategory} groupByYear />}
    />
  );
}
