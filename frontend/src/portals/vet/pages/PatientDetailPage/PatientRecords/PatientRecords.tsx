import './PatientRecords.css';
import type { PetRecord } from '../../../../../api/generated/portal';
import { RecordCategoryView } from '../../../../../components/RecordCategoryView';
import { RecordList } from '../../../components/RecordList';

type Props = { records: PetRecord[] };

export function PatientRecords({ records }: Props) {
  return (
    <RecordCategoryView
      className="patient-records"
      records={records}
      renderList={(inCategory) => <RecordList records={inCategory} groupByYear />}
    />
  );
}
