import * as XLSX from 'xlsx';
import { logger } from '@/lib/winston';

interface AttendanceRecord {
  id: string;
  employeeName: string;
  employeeEmail: string;
  employeeDesignation: string;
  punchInTime: Date | null;
  punchOutTime: Date | null;
  attendanceStatus: string;
  attendanceCount: number;
  day: number;
  month: number;
  year: number;
  location: string;
  workingHours: string;
  createdAt: Date;
}

interface ReportData {
  admin: {
    name: string;
    email: string;
    company: string;
  };
  dateRange: {
    startDate: Date;
    endDate: Date;
  };
  employees: Array<{
    id: string;
    name: string;
    email: string;
    designation: string;
  }>;
  attendanceRecords: AttendanceRecord[];
  summary: {
    totalRecords: number;
    totalEmployees: number;
    totalWorkingDays: number;
    averageAttendance: number;
  };
}

export const generateExcelReport = async (reportData: ReportData): Promise<Buffer> => {
  try {
    // Create a new workbook
    const workbook = XLSX.utils.book_new();

    // 1. Summary Sheet
    const summaryData = [
      ['Attendance Report Summary'],
      [''],
      ['Admin Information'],
      ['Name', reportData.admin.name],
      ['Email', reportData.admin.email],
      ['Company', reportData.admin.company],
      [''],
      ['Report Period'],
      ['Start Date', reportData.dateRange.startDate.toLocaleDateString()],
      ['End Date', reportData.dateRange.endDate.toLocaleDateString()],
      [''],
      ['Statistics'],
      ['Total Records', reportData.summary.totalRecords],
      ['Total Employees', reportData.summary.totalEmployees],
      ['Total Working Days', reportData.summary.totalWorkingDays],
      ['Average Attendance per Employee', reportData.summary.averageAttendance.toFixed(2)],
      [''],
      ['Generated On', new Date().toLocaleString()]
    ];

    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

    // 2. Employee List Sheet
    const employeeData = [
      ['Employee ID', 'Name', 'Email', 'Designation']
    ];

    reportData.employees.forEach(employee => {
      employeeData.push([
        employee.id,
        employee.name,
        employee.email,
        employee.designation
      ]);
    });

    const employeeSheet = XLSX.utils.aoa_to_sheet(employeeData);
    XLSX.utils.book_append_sheet(workbook, employeeSheet, 'Employees');

    // 3. Attendance Records Sheet
    const attendanceData = [
      [
        'Record ID',
        'Employee Name',
        'Employee Email',
        'Designation',
        'Punch In Time',
        'Punch Out Time',
        'Attendance Status',
        'Attendance Count',
        'Date',
        'Location',
        'Working Hours',
        'Created At'
      ]
    ];

    reportData.attendanceRecords.forEach(record => {
      attendanceData.push([
        record.id,
        record.employeeName,
        record.employeeEmail,
        record.employeeDesignation,
        record.punchInTime ? record.punchInTime.toLocaleString() : 'N/A',
        record.punchOutTime ? record.punchOutTime.toLocaleString() : 'N/A',
        record.attendanceStatus,
        record.attendanceCount.toString(),
        `${record.day}/${record.month}/${record.year}`,
        record.location,
        record.workingHours,
        record.createdAt.toLocaleString()
      ]);
    });

    const attendanceSheet = XLSX.utils.aoa_to_sheet(attendanceData);
    XLSX.utils.book_append_sheet(workbook, attendanceSheet, 'Attendance Records');

    // 4. Monthly Summary Sheet
    const monthlyData = [
      ['Month', 'Year', 'Total Records', 'Unique Employees', 'Average Attendance']
    ];

    // Group records by month and year
    const monthlySummary = new Map<string, {
      records: AttendanceRecord[];
      uniqueEmployees: Set<string>;
    }>();

    reportData.attendanceRecords.forEach(record => {
      const key = `${record.month}-${record.year}`;
      if (!monthlySummary.has(key)) {
        monthlySummary.set(key, {
          records: [],
          uniqueEmployees: new Set()
        });
      }
      monthlySummary.get(key)!.records.push(record);
      monthlySummary.get(key)!.uniqueEmployees.add(record.employeeEmail);
    });

    monthlySummary.forEach((data, key) => {
      const [month, year] = key.split('-');
      const avgAttendance = data.records.length / data.uniqueEmployees.size;
      monthlyData.push([
        month,
        year,
        data.records.length.toString(),
        data.uniqueEmployees.size.toString(),
        avgAttendance.toFixed(2)
      ]);
    });

    const monthlySheet = XLSX.utils.aoa_to_sheet(monthlyData);
    XLSX.utils.book_append_sheet(workbook, monthlySheet, 'Monthly Summary');

    // 5. Employee-wise Summary Sheet
    const employeeSummaryData = [
      ['Employee Name', 'Email', 'Designation', 'Total Records', 'Average Attendance Count', 'Attendance Rate (%)']
    ];

    const employeeSummary = new Map<string, {
      records: AttendanceRecord[];
      totalCount: number;
    }>();

    reportData.attendanceRecords.forEach(record => {
      const key = record.employeeEmail;
      if (!employeeSummary.has(key)) {
        employeeSummary.set(key, {
          records: [],
          totalCount: 0
        });
      }
      employeeSummary.get(key)!.records.push(record);
      employeeSummary.get(key)!.totalCount += record.attendanceCount;
    });

    employeeSummary.forEach((data, key) => {
      const record = data.records[0];
      const avgCount = data.totalCount / data.records.length;
      const attendanceRate = (data.totalCount / reportData.summary.totalWorkingDays) * 100;
      
      employeeSummaryData.push([
        record.employeeName,
        record.employeeEmail,
        record.employeeDesignation,
        data.records.length.toString(),
        avgCount.toFixed(2),
        attendanceRate.toFixed(2)
      ]);
    });

    const employeeSummarySheet = XLSX.utils.aoa_to_sheet(employeeSummaryData);
    XLSX.utils.book_append_sheet(workbook, employeeSummarySheet, 'Employee Summary');

    // Convert workbook to buffer
    const excelBuffer = XLSX.write(workbook, { 
      type: 'buffer', 
      bookType: 'xlsx',
      compression: true
    });

    logger.info('Excel report generated successfully', {
      totalSheets: workbook.SheetNames.length,
      totalRecords: reportData.attendanceRecords.length
    });

    return excelBuffer;

  } catch (error) {
    logger.error('Error generating Excel report', { error });
    throw new Error('Failed to generate Excel report');
  }
};
