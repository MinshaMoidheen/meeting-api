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

export const generatePDFReport = async (reportData: ReportData): Promise<Buffer> => {
  try {
    // Generate HTML content for PDF
    const htmlContent = generateHTMLContent(reportData);
    
    // For now, we'll return a simple HTML response
    // In a production environment, you would use a library like puppeteer or html-pdf-node
    // to convert HTML to PDF
    
    const htmlBuffer = Buffer.from(htmlContent, 'utf-8');
    
    logger.info('PDF report generated successfully', {
      totalRecords: reportData.attendanceRecords.length,
      totalEmployees: reportData.summary.totalEmployees
    });

    return htmlBuffer;

  } catch (error) {
    logger.error('Error generating PDF report', { error });
    throw new Error('Failed to generate PDF report');
  }
};

const generateHTMLContent = (reportData: ReportData): string => {
  const formatDate = (date: Date) => date.toLocaleDateString();
  const formatDateTime = (date: Date) => date.toLocaleString();

  return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Attendance Report</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            margin: 20px;
            color: #333;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #007bff;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .header h1 {
            color: #007bff;
            margin: 0;
        }
        .header h2 {
            color: #666;
            margin: 10px 0;
        }
        .summary {
            background-color: #f8f9fa;
            padding: 20px;
            border-radius: 5px;
            margin-bottom: 30px;
        }
        .summary h3 {
            color: #007bff;
            margin-top: 0;
        }
        .summary-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-top: 15px;
        }
        .summary-item {
            background-color: white;
            padding: 15px;
            border-radius: 5px;
            border-left: 4px solid #007bff;
        }
        .summary-item h4 {
            margin: 0 0 5px 0;
            color: #666;
            font-size: 14px;
        }
        .summary-item p {
            margin: 0;
            font-size: 24px;
            font-weight: bold;
            color: #007bff;
        }
        .section {
            margin-bottom: 30px;
        }
        .section h3 {
            color: #007bff;
            border-bottom: 1px solid #ddd;
            padding-bottom: 10px;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
        }
        th, td {
            border: 1px solid #ddd;
            padding: 8px;
            text-align: left;
        }
        th {
            background-color: #f8f9fa;
            font-weight: bold;
        }
        tr:nth-child(even) {
            background-color: #f9f9f9;
        }
        .employee-list {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 15px;
        }
        .employee-card {
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
            border-left: 4px solid #28a745;
        }
        .employee-card h4 {
            margin: 0 0 10px 0;
            color: #007bff;
        }
        .employee-card p {
            margin: 5px 0;
            color: #666;
        }
        .footer {
            margin-top: 50px;
            text-align: center;
            color: #666;
            border-top: 1px solid #ddd;
            padding-top: 20px;
        }
        .status-ontime { color: #28a745; font-weight: bold; }
        .status-late { color: #ffc107; font-weight: bold; }
        .status-halfday { color: #fd7e14; font-weight: bold; }
        .status-early { color: #17a2b8; font-weight: bold; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Attendance Report</h1>
        <h2>${reportData.admin.company}</h2>
        <p>Generated by: ${reportData.admin.name} (${reportData.admin.email})</p>
        <p>Report Period: ${formatDate(reportData.dateRange.startDate)} to ${formatDate(reportData.dateRange.endDate)}</p>
    </div>

    <div class="summary">
        <h3>Report Summary</h3>
        <div class="summary-grid">
            <div class="summary-item">
                <h4>Total Records</h4>
                <p>${reportData.summary.totalRecords}</p>
            </div>
            <div class="summary-item">
                <h4>Total Employees</h4>
                <p>${reportData.summary.totalEmployees}</p>
            </div>
            <div class="summary-item">
                <h4>Working Days</h4>
                <p>${reportData.summary.totalWorkingDays}</p>
            </div>
            <div class="summary-item">
                <h4>Avg Attendance</h4>
                <p>${reportData.summary.averageAttendance.toFixed(2)}</p>
            </div>
        </div>
    </div>

    <div class="section">
        <h3>Employee List</h3>
        <div class="employee-list">
            ${reportData.employees.map(employee => `
                <div class="employee-card">
                    <h4>${employee.name}</h4>
                    <p><strong>Email:</strong> ${employee.email}</p>
                    <p><strong>Designation:</strong> ${employee.designation}</p>
                </div>
            `).join('')}
        </div>
    </div>

    <div class="section">
        <h3>Attendance Records</h3>
        <table>
            <thead>
                <tr>
                    <th>Employee</th>
                    <th>Punch In</th>
                    <th>Punch Out</th>
                    <th>Status</th>
                    <th>Count</th>
                    <th>Date</th>
                    <th>Location</th>
                </tr>
            </thead>
            <tbody>
                ${reportData.attendanceRecords.map(record => `
                    <tr>
                        <td>
                            <strong>${record.employeeName}</strong><br>
                            <small>${record.employeeEmail}</small><br>
                            <small>${record.employeeDesignation}</small>
                        </td>
                        <td>${record.punchInTime ? formatDateTime(record.punchInTime) : 'N/A'}</td>
                        <td>${record.punchOutTime ? formatDateTime(record.punchOutTime) : 'N/A'}</td>
                        <td class="status-${getStatusClass(record.attendanceStatus)}">${record.attendanceStatus}</td>
                        <td>${record.attendanceCount}</td>
                        <td>${record.day}/${record.month}/${record.year}</td>
                        <td>${record.location}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    </div>

    <div class="footer">
        <p>Report generated on ${formatDateTime(new Date())}</p>
        <p>This report contains attendance data for ${reportData.summary.totalEmployees} employees over ${reportData.summary.totalWorkingDays} working days.</p>
    </div>
</body>
</html>
  `;
};

const getStatusClass = (status: string): string => {
  if (status.includes('ontime')) return 'ontime';
  if (status.includes('late')) return 'late';
  if (status.includes('halfday')) return 'halfday';
  if (status.includes('early')) return 'early';
  return 'ontime';
};
