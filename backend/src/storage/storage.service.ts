import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { extname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { promises as fs } from 'fs';
import { existsSync, mkdirSync } from 'fs';

export interface FileUploadResult {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface FileValidation {
  maxSize: number; // in bytes
  allowedMimeTypes: string[];
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private supabase!: SupabaseClient;
  private bucketName: string;
  private useLocalStorage: boolean;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseKey = this.configService.get<string>('SUPABASE_SERVICE_KEY');
    this.bucketName = this.configService.get<string>('SUPABASE_BUCKET', 'echo-uploads');
    this.useLocalStorage = this.configService.get<boolean>('USE_LOCAL_STORAGE', true);

    if (!this.useLocalStorage) {
      if (!supabaseUrl || !supabaseKey) {
        this.logger.warn('Supabase credentials not found. Falling back to local storage mode.');
        this.useLocalStorage = true;
      } else {
        this.supabase = createClient(supabaseUrl, supabaseKey);
        this.logger.log('Supabase Storage initialized');
      }
    }

    if (this.useLocalStorage) {
      this.logger.warn('Using local storage mode (files will not be persisted in production)');
    }
  }

  /**
   * Validate file based on size and mime type
   */
  validateFile(
    file: Express.Multer.File,
    validation: FileValidation,
  ): { valid: boolean; error?: string } {
    // Check file size
    if (file.size > validation.maxSize) {
      const maxSizeMB = (validation.maxSize / (1024 * 1024)).toFixed(2);
      return {
        valid: false,
        error: `File size exceeds maximum allowed size of ${maxSizeMB}MB`,
      };
    }

    // Check mime type
    if (!validation.allowedMimeTypes.includes(file.mimetype)) {
      return {
        valid: false,
        error: `File type ${file.mimetype} is not allowed. Allowed types: ${validation.allowedMimeTypes.join(', ')}`,
      };
    }

    return { valid: true };
  }

  /**
   * Generate a unique filename preserving the extension
   */
  generateUniqueFilename(originalFilename: string): string {
    const ext = extname(originalFilename);
    const uniqueId = uuidv4();
    return `${uniqueId}${ext}`;
  }

  /**
   * Upload file to Supabase Storage
   */
  async uploadFile(
    file: Express.Multer.File,
    folder: string,
    validation: FileValidation,
  ): Promise<FileUploadResult> {
    // Validate file
    const validationResult = this.validateFile(file, validation);
    if (!validationResult.valid) {
      throw new BadRequestException(validationResult.error);
    }

    const filename = this.generateUniqueFilename(file.originalname);
    const filePath = `${folder}/${filename}`;

    if (this.useLocalStorage) {
      // In local mode, save file to disk
      const uploadsDir = join(process.cwd(), 'uploads', folder);

      // Ensure directory exists
      if (!existsSync(uploadsDir)) {
        mkdirSync(uploadsDir, { recursive: true });
      }

      const fullPath = join(uploadsDir, filename);

      try {
        await fs.writeFile(fullPath, file.buffer);
        this.logger.log(`File saved to ${fullPath}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Failed to save file: ${message}`, error);
        throw new BadRequestException('Failed to save file');
      }

      // Use configured backend URL or fallback to localhost for local dev
      const backendUrl = this.configService.get<string>('BACKEND_URL') || 'http://localhost:4000';
      const fileUrl = `${backendUrl}/uploads/${filePath}`;
      return {
        url: fileUrl,
        filename,
        mimeType: file.mimetype,
        size: file.size,
      };
    }

    try {
      // Upload to Supabase
      const { error } = await this.supabase.storage
        .from(this.bucketName)
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (error) {
        this.logger.error(`Upload failed: ${error.message}`, error);
        throw new BadRequestException(`Upload failed: ${error.message}`);
      }

      // Get public URL
      const { data: urlData } = this.supabase.storage.from(this.bucketName).getPublicUrl(filePath);

      return {
        url: urlData.publicUrl,
        filename,
        mimeType: file.mimetype,
        size: file.size,
      };
    } catch (error) {
      this.logger.error('Error uploading file', error);
      throw new BadRequestException('Failed to upload file');
    }
  }

  /**
   * Generate a presigned URL for file upload (for client-side uploads)
   */
  async generatePresignedUploadUrl(
    folder: string,
    filename: string,
  ): Promise<{ uploadUrl: string; filePath: string }> {
    if (this.useLocalStorage) {
      const filePath = `${folder}/${filename}`;
      const backendUrl = this.configService.get<string>('BACKEND_URL') || 'http://localhost:4000';
      return {
        uploadUrl: `${backendUrl}/api/upload/presigned/${filePath}`,
        filePath,
      };
    }

    const filePath = `${folder}/${filename}`;

    try {
      const { data, error } = await this.supabase.storage
        .from(this.bucketName)
        .createSignedUploadUrl(filePath);

      if (error) {
        this.logger.error(`Failed to generate presigned URL: ${error.message}`, error);
        throw new BadRequestException(`Failed to generate presigned URL: ${error.message}`);
      }

      return {
        uploadUrl: data.signedUrl,
        filePath: data.path,
      };
    } catch (error) {
      this.logger.error('Error generating presigned URL', error);
      throw new BadRequestException('Failed to generate presigned URL');
    }
  }

  /**
   * Delete file from storage
   */
  async deleteFile(filePath: string): Promise<void> {
    if (this.useLocalStorage) {
      const fullPath = join(process.cwd(), 'uploads', filePath);
      try {
        if (existsSync(fullPath)) {
          await fs.unlink(fullPath);
          this.logger.log(`File deleted: ${fullPath}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Failed to delete file: ${message}`, error);
      }
      return;
    }

    try {
      const { error } = await this.supabase.storage.from(this.bucketName).remove([filePath]);

      if (error) {
        this.logger.error(`Failed to delete file: ${error.message}`, error);
        throw new BadRequestException(`Failed to delete file: ${error.message}`);
      }

      this.logger.log(`File deleted: ${filePath}`);
    } catch (error) {
      this.logger.error('Error deleting file', error);
      throw new BadRequestException('Failed to delete file');
    }
  }

  /**
   * Get file validation rules for avatars
   */
  getAvatarValidation(): FileValidation {
    return {
      maxSize: 5 * 1024 * 1024, // 5MB
      allowedMimeTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'],
    };
  }

  /**
   * Get file validation rules for message attachments
   */
  getAttachmentValidation(): FileValidation {
    return {
      maxSize: 10 * 1024 * 1024, // 10MB
      allowedMimeTypes: [
        // Images
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/gif',
        'image/webp',
        'image/svg+xml',
        // Documents
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain',
        'text/csv',
      ],
    };
  }
}
