import { Module } from '@nestjs/common';
import { MinioModule } from '../minio/minio.module';
import { AuthModule } from '../auth/auth.module';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { StorePhotoVariantService } from './store-photo-variant.service';

@Module({
  imports: [MinioModule, AuthModule],
  controllers: [MediaController],
  providers: [MediaService, StorePhotoVariantService],
  exports: [MediaService],
})
export class MediaModule {}
