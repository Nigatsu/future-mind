/// <reference types="multer" />
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ImagesService } from './images.service';
import { UploadImageDto, uploadImageOpenApiSchema } from './dto/upload-image.dto';
import { ListImagesDto } from './dto/list-images.dto';
import { ImageResponseDto, PaginatedImagesDto } from './dto/image-response.dto';

@ApiTags('images')
@ApiBearerAuth()
@ApiExtraModels(ImageResponseDto, PaginatedImagesDto)
@Controller('images')
export class ImagesController {
  constructor(private readonly service: ImagesService) {}

  @Post()
  @HttpCode(201)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: maxBytes() },
    }),
  )
  @ApiOperation({ summary: 'Upload and (optionally) resize an image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: uploadImageOpenApiSchema() })
  @ApiResponse({ status: 201, type: ImageResponseDto })
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: UploadImageDto,
  ): Promise<ImageResponseDto> {
    if (!file) throw new BadRequestException('File is required (multipart field "file")');
    return this.service.upload({
      title: body.title,
      width: body.width,
      height: body.height,
      file: {
        buffer: file.buffer,
        mimetype: file.mimetype,
        size: file.size,
        originalname: file.originalname,
      },
    });
  }

  @Get()
  @ApiOperation({ summary: 'List images with optional title filter + pagination' })
  @ApiResponse({ status: 200, type: PaginatedImagesDto })
  async list(@Query() query: ListImagesDto): Promise<PaginatedImagesDto> {
    return this.service.list({ title: query.title, page: query.page, limit: query.limit });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single image by id' })
  @ApiResponse({ status: 200, type: ImageResponseDto })
  async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<ImageResponseDto> {
    return this.service.findOne(id);
  }
}

function maxBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB ?? '10');
  return (Number.isFinite(mb) && mb > 0 ? mb : 10) * 1024 * 1024;
}
