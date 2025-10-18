import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const searchAttendance = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);
    
    // Extract all filtering parameters
    const {
      userId,
      adminId,
      employeeEmail,
      designation,
      attendanceStatus,
      attDesc,
      punched,
      day,
      month,
      year,
      startDate,
      endDate,
      startTime,
      endTime,
      attendanceCount,
      coordinateId,
      faceRef,
      company,
      department
    } = req.query;

    // Build base query
    let baseQuery: any = { isDeleted: { $ne: true } };

    // Add search functionality across multiple fields
    const searchQuery = createSearchQuery(search, [
      'attDesc', 
      'remarks',
      'userId.email',
      'userId.designation',
      'attendanceCoordinateRef.desc'
    ]);
    baseQuery = { ...baseQuery, ...searchQuery };

    // User ID filter
    if (userId) {
      baseQuery.userId = userId;
    }

    // Admin ID filter - filter by users under specific admin
    if (adminId) {
      const usersUnderAdmin = await User.find({ refAdmin: adminId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      baseQuery.userId = { $in: userIds };
    }

    // Employee email filter
    if (employeeEmail) {
      const user = await User.findOne({ 
        email: { $regex: employeeEmail as string, $options: 'i' }, 
        isDeleted: { $ne: true } 
      }).select('_id');
      if (user) {
        baseQuery.userId = user._id;
      } else {
        // If no user found with this email, return empty results
        baseQuery.userId = { $in: [] };
      }
    }

    // Designation filter
    if (designation) {
      const usersWithDesignation = await User.find({ 
        designation: { $regex: designation as string, $options: 'i' }, 
        isDeleted: { $ne: true } 
      }).select('_id');
      const userIds = usersWithDesignation.map(user => user._id);
      if (baseQuery.userId) {
        // If userId is already set, intersect with designation filter
        baseQuery.userId = { $in: [baseQuery.userId].filter(id => userIds.includes(id)) };
      } else {
        baseQuery.userId = { $in: userIds };
      }
    }

    // Company filter
    if (company) {
      const usersInCompany = await User.find({ 
        'refAdmin.company': { $regex: company as string, $options: 'i' },
        isDeleted: { $ne: true } 
      }).select('_id');
      const userIds = usersInCompany.map(user => user._id);
      if (baseQuery.userId) {
        baseQuery.userId = { $in: [baseQuery.userId].filter(id => userIds.includes(id)) };
      } else {
        baseQuery.userId = { $in: userIds };
      }
    }

    // Department filter (if department field exists in User model)
    if (department) {
      const usersInDepartment = await User.find({ 
        department: { $regex: department as string, $options: 'i' },
        isDeleted: { $ne: true } 
      }).select('_id');
      const userIds = usersInDepartment.map(user => user._id);
      if (baseQuery.userId) {
        baseQuery.userId = { $in: [baseQuery.userId].filter(id => userIds.includes(id)) };
      } else {
        baseQuery.userId = { $in: userIds };
      }
    }

    // Attendance status filters
    if (attendanceStatus) {
      const status = attendanceStatus as string;
      if (status === 'present') {
        baseQuery.punched = true;
        baseQuery.attendanceCount = { $gt: 0 };
      } else if (status === 'absent') {
        baseQuery.punched = false;
      } else if (status === 'halfday') {
        baseQuery.attendanceCount = 0.5;
      } else if (status === 'full_day') {
        baseQuery.attendanceCount = 1;
      }
    }

    // Attendance description filter
    if (attDesc) {
      const descriptions = Array.isArray(attDesc) ? attDesc : [attDesc];
      baseQuery.attDesc = { $in: descriptions };
    }

    // Punched status filter
    if (punched !== undefined) {
      baseQuery.punched = punched === 'true';
    }

    // Date filters
    if (day) {
      baseQuery.day = Number(day);
    }
    if (month) {
      baseQuery.month = Number(month);
    }
    if (year) {
      baseQuery.year = Number(year);
    }

    // Date range filters
    if (startDate && endDate) {
      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      baseQuery['attStatus.punchin.dateAndTime'] = { $gte: start, $lte: end };
    } else if (startDate) {
      const start = new Date(startDate as string);
      baseQuery['attStatus.punchin.dateAndTime'] = { $gte: start };
    } else if (endDate) {
      const end = new Date(endDate as string);
      baseQuery['attStatus.punchin.dateAndTime'] = { $lte: end };
    }

    // Time range filters
    if (startTime || endTime) {
      const timeQuery: any = {};
      if (startTime) {
        timeQuery.$gte = new Date(`1970-01-01T${startTime as string}`);
      }
      if (endTime) {
        timeQuery.$lte = new Date(`1970-01-01T${endTime as string}`);
      }
      baseQuery['attStatus.punchin.dateAndTime'] = timeQuery;
    }

    // Attendance count filter
    if (attendanceCount !== undefined) {
      const count = Number(attendanceCount);
      if (count === 0) {
        baseQuery.attendanceCount = 0;
      } else if (count === 0.5) {
        baseQuery.attendanceCount = 0.5;
      } else if (count === 1) {
        baseQuery.attendanceCount = 1;
      } else {
        baseQuery.attendanceCount = count;
      }
    }

    // Coordinate ID filter
    if (coordinateId) {
      baseQuery.attendanceCoordinateRef = coordinateId;
    }

    // Face reference filter
    if (faceRef) {
      baseQuery.faceRef = faceRef;
    }

    // Get total count
    const total = await Attendance.countDocuments(baseQuery);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get attendances with pagination
    const attendances = await Attendance.find(baseQuery)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'userId', 
          select: 'email designation refAdmin department',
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
            select: 'email designation'
          }
        }
      ])
      .sort(createSortQuery(sortBy, sortOrder))
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();

    // Calculate pagination info
    const pagination = calculatePagination(total, page, limit);

    // Calculate summary statistics
    const summary = {
      totalRecords: total,
      presentCount: await Attendance.countDocuments({ ...baseQuery, punched: true, attendanceCount: 1 }),
      halfDayCount: await Attendance.countDocuments({ ...baseQuery, attendanceCount: 0.5 }),
      absentCount: await Attendance.countDocuments({ ...baseQuery, punched: false }),
      lateCount: await Attendance.countDocuments({ ...baseQuery, attDesc: { $in: ['late', 'late_punchin'] } }),
      earlyCount: await Attendance.countDocuments({ ...baseQuery, attDesc: { $in: ['early_punchin', 'early_punchout'] } })
    };

    res.status(200).json({
      message: 'Attendance search completed successfully',
      attendances,
      pagination,
      summary,
      filters: {
        userId,
        adminId,
        employeeEmail,
        designation,
        attendanceStatus,
        attDesc,
        punched,
        day,
        month,
        year,
        startDate,
        endDate,
        startTime,
        endTime,
        attendanceCount,
        coordinateId,
        faceRef,
        company,
        department
      }
    });

    logger.info('Attendance search completed successfully', {
      totalAttendancesReturned: attendances.length,
      totalAttendances: total,
      page,
      limit,
      search: search || 'none',
      filters: req.query,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while searching attendance', {
      error: err,
      searchQuery: req.query,
    });
  }
};

export default searchAttendance;
