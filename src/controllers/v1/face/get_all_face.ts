import { logger } from '@/lib/winston';
import Face from '@/models/face';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAllFace = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query
    const baseQuery = { isDeleted: { $ne: true } };
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['faceId', 'description']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const total = await Face.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get faces with pagination
    const faces = await Face.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'userId', 
          select: 'email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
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

    res.status(200).json({
      message: 'Face data retrieved successfully',
      faces,
      pagination,
    });

    logger.info('Face data retrieved successfully', {
      totalFacesReturned: faces.length,
      totalFaces: total,
      page,
      limit,
      search: search || 'none',
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all face data', {
      error: err,
    });
  }
};

export default getAllFace;
