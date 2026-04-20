import { Module } from '@nestjs/common';
import { ImagesController } from './images.controller';
import { ImagesService } from './images.service';
import { ImagesRepository } from './images.repository';
import { ImageProcessor } from './image-processor';
import { StorageService } from './storage.service';

@Module({
  controllers: [ImagesController],
  providers: [ImagesService, ImagesRepository, ImageProcessor, StorageService],
  exports: [ImagesService],
})
export class ImagesModule {}
