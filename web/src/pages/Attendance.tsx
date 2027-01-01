import { AttendanceTable } from '../parts/AttendanceTable.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';

export function AttendancePage() {
  return (
    <main className="tools tally">
      <ToolsHeader title="Attendance" />
      <AttendanceTable />
    </main>
  );
}
