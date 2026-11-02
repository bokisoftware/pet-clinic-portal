import './PatientRecords.css';
import type { RecordItem } from '../../../../../api/types';
import { RecordCategoryView } from '../../../../../components/RecordCategoryView';
import { RecordList } from '../../../components/RecordList';

type Props = { records: RecordItem[] };

export function PatientRecords({ records }: Props) {
  return (
    <RecordCategoryView
      className="patient-records"
      records={records}
      renderList={(inCategory) => <RecordList records={inCategory} groupByYear />}
    />
  );
}
