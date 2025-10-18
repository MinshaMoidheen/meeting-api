import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import Admin from '@/models/admin';
import { generateExcelReport } from '../../../services/excelService';
import { generatePDFReport } from '../../../services/pdfService';
import type { Request, Response } from 'express';

const generateAttendanceReport = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('=== ATTENDANCE REPORT DEBUG START ===');
    console.log('Request query:', req.query);
    console.log('Validated query:', req.validatedQuery);
    console.log('User ID:', req.userId);
    console.log('User Role:', req.userRole);
    
    // Use validated query data if available, otherwise fall back to raw query
    const queryData = req.validatedQuery || req.query;
    const { reportType, startDate, endDate } = queryData;

    // Validate report type
    if (!reportType || !['excel', 'pdf'].includes(reportType as string)) {
      console.log('Invalid report type:', reportType);
      res.status(400).json({
        code: 'BadRequest',
        message: 'Report type must be either "excel" or "pdf"',
      });
      return;
    }

    // Validate date range
    if (!startDate || !endDate) {
      console.log('Missing required parameters');
      res.status(400).json({
        code: 'BadRequest',
        message: 'Start date and end date are required',
      });
      return;
    }

    console.log('Using validated dates:');
    console.log('  startDate:', startDate);
    console.log('  endDate:', endDate);
    console.log('  startDate type:', typeof startDate);
    console.log('  endDate type:', typeof endDate);
    
    // Dates are already transformed by Zod validation middleware
    const start = startDate as unknown as Date;
    const end = endDate as unknown as Date;
    
    console.log('Using dates:');
    console.log('  start:', start.toISOString());
    console.log('  end:', end.toISOString());
    console.log('  start valid:', !isNaN(start.getTime()));
    console.log('  end valid:', !isNaN(end.getTime()));

    console.log('Date comparison:');
    console.log('  start > end:', start > end);
    console.log('  start <= end:', start <= end);
    console.log('  time difference (ms):', end.getTime() - start.getTime());

    if (start > end) {
      console.log('Start date is after end date');
      res.status(400).json({
        code: 'BadRequest',
        message: 'Start date must be before or equal to end date',
      });
      return;
    }

    // Check if user is admin
    console.log('Checking user role...');
    if (req.userRole !== 'admin') {
      console.log('User is not admin, role:', req.userRole);
      res.status(403).json({
        code: 'Forbidden',
        message: 'Only admins can generate attendance reports',
      });
      return;
    }
    console.log('User is admin, proceeding...');

    // Get admin details
    console.log('Fetching admin details for ID:', req.userId);
    const admin = await Admin.findById(req.userId).select('name email company');
    console.log('Admin found:', admin ? 'Yes' : 'No');
    if (!admin) {
      console.log('Admin not found in database');
      res.status(404).json({
        code: 'NotFound',
        message: 'Admin not found',
      });
      return;
    }
    console.log('Admin details:', { name: admin.name, email: admin.email, company: admin.company });

    // Get users under this admin
    console.log('Fetching users under admin...');
    const usersUnderAdmin = await User.find({ 
      refAdmin: req.userId, 
      isDeleted: { $ne: true } 
    }).select('_id email designation').lean();
    console.log('Users found under admin:', usersUnderAdmin.length);

    if (usersUnderAdmin.length === 0) {
      console.log('No employees found under this admin');
      res.status(404).json({
        code: 'NotFound',
        message: 'No employees found under this admin',
      });
      return;
    }

    const userIds = usersUnderAdmin.map(user => user._id);
    console.log('User IDs to query:', userIds);

    // Build query for attendance records
    console.log('Building attendance query...');
    const query = {
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      punched: true,
      createdAt: {
        $gte: start,  // Start of day (00:00:00)
        $lte: end     // End of day (23:59:59.999)
      }
    };
    console.log('Query built:', JSON.stringify(query, null, 2));

    // Get attendance records with populated data
    console.log('Fetching attendance records...');
    const attendanceRecords = await Attendance.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'userId', 
          select: 'name email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          }
        },
        { 
          path: 'attendanceCoordinateRef', 
          select: 'desc longitude latitude radius workingHours adminId',
          populate: {
            path: 'adminId',
            select: 'name email company'
          }
        },
        { 
          path: 'faceRef', 
          select: 'userId',
          populate: {
            path: 'userId',
            select: 'name email designation'
          }
        }
      ])
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    console.log('Attendance records found:', attendanceRecords.length);

    // Prepare report data
    console.log('Preparing report data...');
    const reportData = {
      admin: {
        name: admin.name,
        email: admin.email,
        company: admin.company
      },
      dateRange: {
        startDate: start,
        endDate: end
      },
      employees: usersUnderAdmin.map(user => ({
        id: user._id.toString(),
        name: user.email, // Using email as name since User model doesn't have name field
        email: user.email,
        designation: user.designation
      })),
      attendanceRecords: attendanceRecords.map(record => ({
        id: record._id.toString(),
        employeeName: (record.userId as any).email, // Using email as name since User model doesn't have name field
        employeeEmail: (record.userId as any).email,
        employeeDesignation: (record.userId as any).designation,
        punchInTime: record.attStatus.punchin?.dateAndTime || null,
        punchOutTime: record.attStatus.punchout?.dateAndTime || null,
        attendanceStatus: record.attDesc.join(', '),
        attendanceCount: record.attendanceCount,
        day: record.day,
        month: record.month,
        year: record.year,
        location: (record.attendanceCoordinateRef as any).desc || 'N/A',
        workingHours: (record.attendanceCoordinateRef as any).workingHours || 'N/A',
        createdAt: record.createdAt || new Date()
      })),
      summary: {
        totalRecords: attendanceRecords.length,
        totalEmployees: usersUnderAdmin.length,
        totalWorkingDays: Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1,
        averageAttendance: usersUnderAdmin.length > 0 ? attendanceRecords.length / usersUnderAdmin.length : 0
      }
    };
    console.log('Report data prepared successfully');
    console.log('Report data summary:', {
      adminName: reportData.admin.name,
      employeeCount: reportData.employees.length,
      recordCount: reportData.attendanceRecords.length,
      totalWorkingDays: reportData.summary.totalWorkingDays
    });

    // Generate report based on type
    console.log('Generating report type:', reportType);
    if (reportType === 'excel') {
      console.log('Starting Excel report generation...');
      try {
        const excelBuffer = await generateExcelReport(reportData);
        console.log('Excel report generated successfully, buffer size:', excelBuffer.length);
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="attendance_report_${start.toISOString().split('T')[0]}_to_${end.toISOString().split('T')[0]}.xlsx"`);
        console.log('Sending Excel response...');
        res.send(excelBuffer);
        console.log('Excel response sent successfully');
      } catch (excelError) {
        console.log('Excel generation error:', excelError);
        throw excelError;
      }
    } else if (reportType === 'pdf') {
      console.log('Starting PDF report generation...');
      try {
        const pdfBuffer = await generatePDFReport(reportData);
        console.log('PDF report generated successfully, buffer size:', pdfBuffer.length);
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="attendance_report_${start.toISOString().split('T')[0]}_to_${end.toISOString().split('T')[0]}.pdf"`);
        console.log('Sending PDF response...');
        res.send(pdfBuffer);
        console.log('PDF response sent successfully');
      } catch (pdfError) {
        console.log('PDF generation error:', pdfError);
        throw pdfError;
      }
    }

    logger.info('Attendance report generated successfully', {
      reportType,
      startDate: start,
      endDate: end,
      adminId: req.userId,
      totalRecords: attendanceRecords.length,
      totalEmployees: usersUnderAdmin.length
    });

  } catch (err) {
    console.log('=== ATTENDANCE REPORT DEBUG - ERROR CAUGHT ===');
    console.log('Error type:', typeof err);
    console.log('Error message:', err instanceof Error ? err.message : 'Unknown error');
    console.log('Error stack:', err instanceof Error ? err.stack : 'No stack trace');
    console.log('Full error object:', err);
    console.log('=== ATTENDANCE REPORT DEBUG - ERROR END ===');
    
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while generating attendance report', {
      error: err,
      reportType: req.query.reportType,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      adminId: req.userId
    });
  }
};

export default generateAttendanceReport;
