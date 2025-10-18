import { logger } from '@/lib/winston';

// Face Recognition API Configuration
const FACE_API_BASE_URL =
  process.env.FACE_API_BASE_URL || 'https://api.face-recognition.com';
const FACE_API_KEY = process.env.FACE_API_KEY || '';

export interface FaceEnrollmentResponse {
  success: boolean;
  confidence: number;
  message?: string;
}

export interface FaceVerificationResponse {
  success: boolean;
  match: boolean;
  confidence: number;
  userId?: string;
  message?: string;
}

export interface FaceEnrollmentRequest {
  userId: string;
  images: string[]; // Base64 encoded images
  metadata?: {
    name?: string;
    email?: string;
  };
}

export interface FaceVerificationRequest {
  faceId: string; // MongoDB _id of the face record
  image: string; // Base64 encoded image to verify
}

export interface FaceComparisonResponse {
  success: boolean;
  match: boolean;
  confidence: number;
  faceId?: string;
  message?: string;
}

export interface FaceComparisonRequest {
  file: Buffer; // Image file buffer
  known_face_encodings: string; // JSON string of face encodings array with encoding data
}

export interface FaceEncodingResponse {
  success: boolean;
  encodings: number[][]; // Array of face encodings (128-dimensional vectors)
  faceCount: number; // Number of faces detected
  message?: string;
}

export interface FaceEncodingRequest {
  file: Buffer; // Image file buffer
}

/**
 * Enroll user face data by sending multiple images to face recognition API
 * @param enrollmentData - User data and images for enrollment
 * @returns Promise<FaceEnrollmentResponse>
 */
export const enrollUserFace = async (
  enrollmentData: FaceEnrollmentRequest,
): Promise<FaceEnrollmentResponse> => {
  try {
    const response = await fetch(`${FACE_API_BASE_URL}/enroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${FACE_API_KEY}`,
      },
      body: JSON.stringify({
        userId: enrollmentData.userId,
        images: enrollmentData.images,
        metadata: enrollmentData.metadata,
        // Additional parameters for face recognition
        minImages: 3, // Minimum 3 images required
        maxImages: 10, // Maximum 10 images
        qualityThreshold: 0.7, // Minimum quality threshold
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      logger.error('Face enrollment API error', {
        status: response.status,
        error: data,
        userId: enrollmentData.userId,
      });

      return {
        success: false,
        confidence: 0,
        message: data.message || 'Face enrollment failed',
      };
    }

    logger.info('Face enrollment successful', {
      userId: enrollmentData.userId,
      confidence: data.confidence,
    });

    return {
      success: true,
      confidence: data.confidence,
      message: data.message,
    };
  } catch (error) {
    logger.error('Face enrollment API call failed', {
      error: error,
      userId: enrollmentData.userId,
    });

    return {
      success: false,
      confidence: 0,
      message: 'Face enrollment API call failed',
    };
  }
};

/**
 * Verify face against stored face data
 * @param verificationData - Face ID and image to verify
 * @returns Promise<FaceVerificationResponse>
 */
export const verifyUserFace = async (
  verificationData: FaceVerificationRequest,
): Promise<FaceVerificationResponse> => {
  try {
    const response = await fetch(`${FACE_API_BASE_URL}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${FACE_API_KEY}`,
      },
      body: JSON.stringify({
        faceId: verificationData.faceId, // This is now the MongoDB _id
        image: verificationData.image,
        // Additional parameters for verification
        confidenceThreshold: 0.8, // Minimum confidence for match
        livenessCheck: true, // Enable liveness detection
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      logger.error('Face verification API error', {
        status: response.status,
        error: data,
        faceId: verificationData.faceId,
      });

      return {
        success: false,
        match: false,
        confidence: 0,
        message: data.message || 'Face verification failed',
      };
    }

    logger.info('Face verification completed', {
      faceId: verificationData.faceId,
      match: data.match,
      confidence: data.confidence,
    });

    return {
      success: true,
      match: data.match,
      confidence: data.confidence,
      userId: data.userId,
      message: data.message,
    };
  } catch (error) {
    logger.error('Face verification API call failed', {
      error: error,
      faceId: verificationData.faceId,
    });

    return {
      success: false,
      match: false,
      confidence: 0,
      message: 'Face verification API call failed',
    };
  }
};

/**
 * Delete face data from face recognition API
 * @param faceId - MongoDB _id of the face record to delete
 * @returns Promise<boolean>
 */
export const deleteUserFace = async (faceId: string): Promise<boolean> => {
  try {
    const response = await fetch(`${FACE_API_BASE_URL}/delete/${faceId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${FACE_API_KEY}`,
      },
    });

    if (!response.ok) {
      logger.error('Face deletion API error', {
        status: response.status,
        faceId: faceId,
      });
      return false;
    }

    logger.info('Face deletion successful', {
      faceId: faceId,
    });

    return true;
  } catch (error) {
    logger.error('Face deletion API call failed', {
      error: error,
      faceId: faceId,
    });
    return false;
  }
};

/**
 * Update face data in face recognition API
 * @param faceId - MongoDB _id of the face record to update
 * @param images - New images to update with
 * @returns Promise<FaceEnrollmentResponse>
 */
export const updateUserFace = async (
  faceId: string,
  images: string[],
): Promise<FaceEnrollmentResponse> => {
  try {
    const response = await fetch(`${FACE_API_BASE_URL}/update/${faceId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${FACE_API_KEY}`,
      },
      body: JSON.stringify({
        images: images,
        qualityThreshold: 0.7,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      logger.error('Face update API error', {
        status: response.status,
        error: data,
        faceId: faceId,
      });

      return {
        success: false,
        confidence: 0,
        message: data.message || 'Face update failed',
      };
    }

    logger.info('Face update successful', {
      faceId: faceId,
      confidence: data.confidence,
    });

    return {
      success: true,
      confidence: data.confidence,
      message: data.message,
    };
  } catch (error) {
    logger.error('Face update API call failed', {
      error: error,
      faceId: faceId,
    });

    return {
      success: false,
      confidence: 0,
      message: 'Face update API call failed',
    };
  }
};

/**
 * Compare faces using external face comparison API
 * @param comparisonData - File buffer and known face encodings
 * @returns Promise<FaceComparisonResponse>
 */
export const compareFaces = async (
  comparisonData: FaceComparisonRequest,
): Promise<FaceComparisonResponse> => {
  try {
    console.log('=== FACE COMPARISON Data  ===');
    console.log(comparisonData.known_face_encodings);
    // Create FormData for multipart/form-data request
    const formData = new FormData();
    formData.append('file', new Blob([comparisonData.file]), 'image.jpg');
    formData.append(
      'known_face_encodings',
      comparisonData.known_face_encodings,
    );

    const response = await fetch(
      'http://localhost:8000/faceapi/compare-faces',
      {
        method: 'POST',
        body: formData,
      },
    );

    const data = await response.json();

    console.log('Face Comparison API Response:', data);

    if (!response.ok) {
      logger.error('Face comparison API error', {
        status: response.status,
        error: data,
      });

      return {
        success: false,
        match: false,
        confidence: 0,
        message: data.message || 'Face comparison failed',
      };
    }

    logger.info('Face comparison completed', {
      match: data.match,
      confidence: data.confidence,
    });

    return {
      success: true,
      match: data.recognized || false,
      confidence: data.confidence || 1,
      faceId: data.faceId,
      message: data.message,
    };
  } catch (error) {
    logger.error('Face comparison API call failed', {
      error: error,
    });

    return {
      success: false,
      match: false,
      confidence: 0,
      message: 'Face comparison API call failed',
    };
  }
};

/**
 * Extract face encodings from an image using external face encoding API
 * @param encodingData - Image file buffer
 * @returns Promise<FaceEncodingResponse>
 */
export const extractFaceEncodings = async (
  encodingData: FaceEncodingRequest,
): Promise<FaceEncodingResponse> => {
  try {
    console.log('=== EXTRACT FACE ENCODINGS API CALL ===');
    console.log('File buffer size:', encodingData.file.length);
    console.log('File buffer type:', typeof encodingData.file);

    // Create FormData for multipart/form-data request
    const formData = new FormData();
    formData.append('file', new Blob([encodingData.file]), 'image.jpg');

    console.log(
      'FormData created, making API call to: http://ai.saasa.shop/faceapi/extract-encodings',
    );

    const response = await fetch(
      'http://127.0.0.1:8000/faceapi/extract-encodings',
      {
        method: 'POST',
        body: formData,
      },
    );

    console.log('API Response status:', response.status);
    console.log(
      'API Response headers:',
      Object.fromEntries(response.headers.entries()),
    );

    const data = await response.json();
    console.log('API Response data:', JSON.stringify(data, null, 2));

    if (!response.ok) {
      console.log('API call failed with status:', response.status);
      logger.error('Face encoding extraction API error', {
        status: response.status,
        error: data,
      });

      return {
        success: false,
        encodings: [],
        faceCount: 0,
        message:
          data.detail || data.message || 'Face encoding extraction failed',
      };
    }

    console.log(
      'API call successful, face count:',
      data.faceCount ||
        data.face_encodings?.length ||
        data.encodings?.length ||
        0,
    );
    logger.info('Face encoding extraction completed', {
      faceCount:
        data.faceCount ||
        data.face_encodings?.length ||
        data.encodings?.length ||
        0,
    });

    return {
      success: true,
      encodings: data.face_encodings || data.encodings || [],
      faceCount:
        data.faceCount ||
        data.face_encodings?.length ||
        data.encodings?.length ||
        0,
      message: data.message,
    };
  } catch (error) {
    console.log('API call error:', error);
    console.log('Error stack:', (error as Error).stack);
    logger.error('Face encoding extraction API call failed', {
      error: error,
    });

    return {
      success: false,
      encodings: [],
      faceCount: 0,
      message: 'Face encoding extraction API call failed',
    };
  }
};
